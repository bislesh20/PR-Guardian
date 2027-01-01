import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { reviewsRouter } from "./routes/reviews.js";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/reviews", reviewsRouter);
app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.listen(config.port, () => {
  console.log(`PR Guardian API listening on http://localhost:${config.port}`);
});
