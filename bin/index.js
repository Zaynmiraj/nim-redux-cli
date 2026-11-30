#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const inquirer = require("inquirer");
const { execSync } = require("child_process");

const cwd = process.cwd();

// Directory paths
const reduxDir = path.join(cwd, "src/redux");
const slicesDir = path.join(reduxDir, "slices");
const serviceDir = path.join(reduxDir, "service");
const utilsDir = path.join(cwd, "src/utils");
const libDir = path.join(cwd, "src/lib");

// Detect project type
function detectProjectType() {
  if (fs.existsSync(path.join(cwd, "next.config.js"))) return "nextjs";
  if (fs.existsSync(path.join(cwd, "app/_layout.js"))) return "expo";
  if (
    fs.existsSync(path.join(cwd, "android")) ||
    fs.existsSync(path.join(cwd, "ios"))
  )
    return "react-native";
  return "react"; // default: CRA
}

// Entry file detection
function findAppEntryFile(type) {
  const files = {
    react: ["src/main.js", "src/main.tsx", "src/main.jsx"],
    nextjs: ["app/layout.js", "app/layout.tsx", "app/layout.jsx"],
    "react-native": ["App.js", "App.tsx", "App.jsx"],
    expo: ["app/_layout.js", "app/_layout.tsx", "app/_layout.jsx"],
  };
  return files[type].find((f) => fs.existsSync(path.join(cwd, f)));
}

// Ensure folder exists
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`📁 Created directory: ${dir}`);
  }
}

// Create file if it doesn't exist
function writeFile(filePath, content) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, content);
    console.log(`📄 Created file: ${filePath}`);
  }
}

// Install required dependencies
function installDependencies(deps) {
  console.log("📦 Installing dependencies...");
  try {
    execSync(`npm install ${deps.join(" ")}`, { stdio: "inherit" });
    console.log("✅ Dependencies installed successfully.");
  } catch (err) {
    console.error("❌ Failed to install dependencies.", err);
  }
}

// Inject <Provider> into app entry
function injectProvider(appFilePath, type) {
  if (!fs.existsSync(appFilePath)) {
    console.warn("❌ App entry file not found.");
    return;
  }

  let content = fs.readFileSync(appFilePath, "utf8");
  if (content.includes("Provider")) {
    console.log("✅ Provider already injected.");
    return;
  }

  const importStore =
    type === "nextjs" || type === "expo"
      ? "import { store } from '../redux/store';"
      : "import { store } from './redux/store';";

  const updated = `
import { Provider } from 'react-redux';
${importStore}

${content
  .replace(/export default function [^\(]+\(/, (match) => `${match}`)
  .replace(/return\s*\(/, "return (\n  <Provider store={store}>")
  .replace(/\n\);/, "\n  </Provider>\n);")}
`;

  fs.writeFileSync(appFilePath, updated, "utf8");
  console.log(`🧵 <Provider> wrapped in ${appFilePath}`);
}

// RTK Query Setup
function createRTKFiles() {
  const storeCode = `
import { configureStore } from "@reduxjs/toolkit";
import backendApi from "./service/backendApi";
import { NODE_ENV } from "../utils/constant";
import { createRequire } from 'module';

var require = createRequire(import.meta.url);
var module = { exports: {} };

export const store = configureStore({
  reducer: {
    [backendApi.reducerPath]: backendApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: false }).concat(backendApi.middleware),
  devTools: NODE_ENV === "development",
});

export default store;
