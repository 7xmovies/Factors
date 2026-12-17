import type { ProgressionDefinition } from "./types";

export const progression: ProgressionDefinition = {
  maximumDefinedLevel: 30,
  levels: [
    { level: 1, experienceRequired: 0, chapter: 1, title: "First Light" },
    { level: 2, experienceRequired: 100, chapter: 1, title: "Raw Foundations" },
    { level: 3, experienceRequired: 240, chapter: 2, title: "First Processing" },
    { level: 4, experienceRequired: 420, chapter: 2, title: "Resource Expansion" },
    { level: 5, experienceRequired: 650, chapter: 3, title: "Industrial Age" },
    { level: 6, experienceRequired: 920, chapter: 3, title: "Connected Operations" },
    { level: 7, experienceRequired: 1250, chapter: 3, title: "Metalworking" },
    { level: 8, experienceRequired: 1640, chapter: 3, title: "Materials Growth" },
    { level: 9, experienceRequired: 2100, chapter: 3, title: "Advanced Extraction" },
    { level: 10, experienceRequired: 2650, chapter: 4, title: "Chemical Foundations" },
    { level: 11, experienceRequired: 3300, chapter: 4, title: "Process Chemistry" },
    { level: 12, experienceRequired: 4050, chapter: 4, title: "Industrial Gases" },
    { level: 13, experienceRequired: 4900, chapter: 4, title: "Polymer Science" },
    { level: 14, experienceRequired: 5850, chapter: 5, title: "Digital Materials" },
    { level: 15, experienceRequired: 6900, chapter: 5, title: "Energy Materials" },
    { level: 16, experienceRequired: 8050, chapter: 5, title: "Precision Industry" },
    { level: 17, experienceRequired: 9300, chapter: 5, title: "Microfabrication" },
    { level: 18, experienceRequired: 10650, chapter: 5, title: "Electronics" },
    { level: 19, experienceRequired: 12100, chapter: 6, title: "Energy Storage" },
    { level: 20, experienceRequired: 13700, chapter: 6, title: "Automation Era" },
    { level: 21, experienceRequired: 15450, chapter: 6, title: "Semiconductor Industry" },
    { level: 22, experienceRequired: 17350, chapter: 7, title: "Smart Systems" },
    { level: 23, experienceRequired: 19400, chapter: 7, title: "Mobility" },
    { level: 24, experienceRequired: 21600, chapter: 7, title: "Robotics" },
    { level: 25, experienceRequired: 24050, chapter: 8, title: "Global Network" },
    { level: 26, experienceRequired: 26750, chapter: 8, title: "Advanced Materials" },
    { level: 27, experienceRequired: 29700, chapter: 8, title: "High-performance Industry" },
    { level: 28, experienceRequired: 32900, chapter: 9, title: "Aerospace" },
    { level: 29, experienceRequired: 36400, chapter: 9, title: "Industrial Civilization" },
    { level: 30, experienceRequired: 40200, chapter: 10, title: "Industrial Empire" }
  ],
  antiFarming: { diminishingReturnsAfterRepeatedActions: 10, repeatRewardMultiplier: 0.25, resetWindowHours: 24 }
};
