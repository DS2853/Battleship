// ESLint flat config. Lints the browser game files and the Node test runner.
"use strict";

const js = require("@eslint/js");

const browserGlobals = {
  window: "readonly",
  document: "readonly",
  location: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  self: "readonly",
  AudioContext: "readonly",
  webkitAudioContext: "readonly",
};

const nodeGlobals = {
  require: "readonly",
  module: "writable",
  process: "readonly",
  console: "readonly",
};

module.exports = [
  { ignores: ["node_modules/**"] },
  js.configs.recommended,
  {
    files: ["game.js", "ai.js", "app.js"],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: "script",
      globals: {
        ...browserGlobals,
        module: "writable",
        console: "readonly",
        Game: "readonly",
        AI: "readonly",
      },
    },
  },
  {
    files: ["tests.js", "eslint.config.js"],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: "script",
      globals: nodeGlobals,
    },
  },
];
