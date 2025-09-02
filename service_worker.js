"use strict";

// MV3 service worker bootstraps background modules and proxies events

// Simple lastError guard
function checkedLastError() { chrome.runtime.lastError; }

// Import shared libs needed in the worker context and core background handlers.
// Keep XHR/DOM-dependent modules out of the service worker.
importScripts(
  "/lib/languages.js",
  "/lib/config.js",
  "/lib/platformInfo.js",
  "/background/translationCache.js",
  "/background/background.js"
);

// Keep service worker alive briefly on key events
chrome.runtime.onInstalled.addListener(() => {});

let creatingOffscreen;
async function ensureOffscreenDocument() {
  if (!chrome.offscreen) return;
  if (creatingOffscreen) return creatingOffscreen;
  creatingOffscreen = (async () => {
    try {
      // Attempt to create; if already exists, this will throw—ignore it.
      await chrome.offscreen.createDocument({
        url: "offscreen/offscreen.html",
        reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
        justification: "Play TTS audio and perform translation network requests in a DOM context"
      });
    } catch (e) {
      // Ignore errors like 'Offscreen document already exists'
    }
  })();
  await creatingOffscreen;
  creatingOffscreen = null;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const actionsForOffscreen = new Set([
    "translateHTML",
    "translateText",
    "translateSingleText",
    "textToSpeech",
    "playAudio",
    "stopAudio"
  ]);

  if (actionsForOffscreen.has(message?.action)) {
    (async () => {
      try {
        await ensureOffscreenDocument();
        chrome.runtime.sendMessage(message, response => {
          checkedLastError();
          sendResponse(response);
        });
      } catch (e) {
        console.error(e);
        sendResponse();
      }
    })();
    return true;
  }
});


