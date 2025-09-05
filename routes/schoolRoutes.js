import express from "express";
import { body, query, validationResult } from "express-validator";
import pool from "../db.js";

const router = express.Router();

// Utility function to calculate distance in meters using Haversine formula
function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = deg => (deg * Math.PI) / 180;
  const R = 6371000; // meters (Earth radius)
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.asin(Math.sqrt(a));
}

// =============================
// POST /api/addSchool
// =============================
router.post(
  "/addSchool",
  [
    body("name").isString().trim().notEmpty().withMessage("name is required"),
    body("address").isString().trim().notEmpty().withMessage("address is required"),
    body("latitude").isFloat({ min: -90, max: 90 }).withMessage("valid latitude required"),
    body("longitude").isFloat({ min: -180, max: 180 }).withMessage("valid longitude required")
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, address, latitude, longitude } = req.body;

    try {
      const result = await pool.query(
        `INSERT INTO schools (name, address, latitude, longitude) 
         VALUES ($1, $2, $3, $4) 
         RETURNING *`,
        [name, address, parseFloat(latitude), parseFloat(longitude)]
      );

      res.status(201).json({ message: "School added", school: result.rows[0] });
    } catch (err) {
      console.error("DB error:", err);
      res.status(500).json({ error: "Database error" });
    }
  }
);

// =============================
// GET /api/listSchools
// =============================
router.get(
  "/listSchools",
  [
    query("latitude").exists().withMessage("latitude required").bail()
      .isFloat({ min: -90, max: 90 }).withMessage("valid latitude required"),
    query("longitude").exists().withMessage("longitude required").bail()
      .isFloat({ min: -180, max: 180 }).withMessage("valid longitude required"),
    query("limit").optional().isInt({ min: 1, max: 100 })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const lat = parseFloat(req.query.latitude);
    const lng = parseFloat(req.query.longitude);
    let limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;
    if (isNaN(limit) || limit <= 0) limit = 50;

    try {
      const result = await pool.query(
        `SELECT id, name, address, latitude, longitude FROM schools`
      );

      const enriched = result.rows.map(r => ({
        ...r,
        distance_meters: haversineMeters(lat, lng, Number(r.latitude), Number(r.longitude))
      }));

      enriched.sort((a, b) => a.distance_meters - b.distance_meters);

      res.json({
        count: enriched.length,
        origin: { latitude: lat, longitude: lng },
        schools: enriched.slice(0, limit)
      });
    } catch (err) {
      console.error("DB error:", err);
      res.status(500).json({ error: "Database error" });
    }
  }
);

export default router;
