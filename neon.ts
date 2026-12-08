import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // The application keeps its existing Express admin authentication.
  // Neon Auth remains provisioned but is intentionally not wired into login.
  aiGateway: true,
  buckets: {
    uploads: { access: "private" },
  },
  preview: {
    realtime: {
      allowedOrigins: [
        "https://www.ekopdesignzhub.org",
        "https://ekopdesignzhub.org",
        "https://ekop-designz-hub.onrender.com",
      ],
    },
  },
  branch: (branch) => {
    if (branch.isDefault) return {};
    if (!branch.exists) {
      return {
        ttl: "7d",
        postgres: {
          computeSettings: {
            autoscalingLimitMinCu: 0.25,
            autoscalingLimitMaxCu: 0.25,
          },
        },
      };
    }
    return {};
  },
});
