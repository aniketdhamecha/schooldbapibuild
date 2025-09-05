import express from "express";
import dotenv from "dotenv";
import cors from "cors";                
import schoolRoutes from "./routes/schoolRoutes.js";

dotenv.config();

const app = express();


app.use(cors());

app.use(express.json());

// Routes
app.use("/api", schoolRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
