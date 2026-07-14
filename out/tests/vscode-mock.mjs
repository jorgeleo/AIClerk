// tests/vscode-mock.mjs
var window = { registerWebviewViewProvider() {
} };
var WebviewViewProvider = class {
};
export {
  WebviewViewProvider,
  window
};
