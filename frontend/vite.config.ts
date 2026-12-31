/// <reference types="vitest" />
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import ui from "@nuxt/ui/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    ui({
      colorMode: false,
      theme: {
        colors: ["primary", "secondary", "success", "info", "warning", "error"],
        defaultVariants: {
          color: "primary",
          size: "md",
        },
      },
      ui: {
        colors: {
          primary: "blue",
          secondary: "indigo",
          neutral: "slate",
          success: "emerald",
          warning: "amber",
          error: "red",
          info: "sky",
        },
        card: {
          slots: {
            root: "rounded-lg overflow-hidden shadow-sm",
          },
        },
        modal: {
          slots: {
            overlay: "fixed inset-0 bg-neutral-900/55 backdrop-blur-xs",
          },
        },
      },
      components: {
        dirs: [],
        dts: "src/components.d.ts",
      },
      autoImport: {
        dts: "src/auto-imports.d.ts",
      },
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_API_TARGET || "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "happy-dom",
    globals: true,
    include: ["src/**/*.{test,spec}.ts"],
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,vue}"],
      exclude: [
        "src/**/*.{test,spec}.ts",
        "src/**/*.d.ts",
        "src/types/**",
        "src/test/**",
        "src/main.ts",
      ],
      reporter: ["text-summary", "lcov"],
      // Ratchet: fails if coverage drops below the floor. Raise as tests are added.
      thresholds: {
        statements: 85,
        branches: 87,
        functions: 73,
        lines: 87,
      },
    },
  },
});
