import { Router } from "express";
import { prisma } from "../db/client.js";

export const reviewsRouter = Router();

reviewsRouter.get("/", async (_req, res) => {
  const reviews = await prisma.review.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { guardrailFlags: true, judgeVerdicts: true },
  });
  res.json(reviews);
});

reviewsRouter.get("/:id", async (req, res) => {
  const review = await prisma.review.findUnique({
    where: { id: req.params.id },
    include: { guardrailFlags: true, judgeVerdicts: true },
  });
  if (!review) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(review);
});

reviewsRouter.get("/stats/summary", async (_req, res) => {
  const [total, byRisk, flagged] = await Promise.all([
    prisma.review.count(),
    prisma.review.groupBy({ by: ["riskLevel"], _count: true }),
    prisma.review.count({ where: { guardrailFlags: { some: {} } } }),
  ]);
  res.json({ total, byRisk, flagged });
});
