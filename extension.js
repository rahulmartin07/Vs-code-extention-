const vscode = require("vscode");
const path = require("path");
const { generateTestFromMarkdown, createFallbackTest } = require("./aiGenerator");

/**
 * Get output file path with user input
 * @param {string} workspaceFolder - Workspace folder path
 * @param {string} currentFileName - Current file name
 * @returns {Promise<string|null>} Selected file path or null if cancelled
 */
async function getOutputFilePath(workspaceFolder, currentFileName) {
  const baseName = path.basename(currentFileName, path.extname(currentFileName));
  const defaultFileName = `${baseName}.test.js`;
  
  const fileName = await vscode.window.showInputBox({
    prompt: "Enter the test file name",
    value: defaultFileName,
    placeHolder: "e.g., login.test.js",
    validateInput: (value) => {
      if (!value) return "File name cannot be empty";
      if (!value.endsWith('.js') && !value.endsWith('.ts')) {
        return "File should have .js or .ts extension";
      }
      return null;
    }
  });

  if (!fileName) return null;

  // Get output directory from settings
  const configuration = vscode.workspace.getConfiguration("copilotTestGen");
  const outputDir = configuration.get("outputDirectory") || "tests";
  
  const testsDir = path.join(workspaceFolder, outputDir);
  return path.join(testsDir, fileName);
}

/**
 * Ensure directory exists
 * @param {string} dirPath - Directory path to create
 */
async function ensureDirectoryExists(dirPath) {
  const fs = require('fs').promises;
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

/**
 * Save generated test to file
 * @param {string} content - Test content to save
 * @param {string} filePath - File path to save to
 */
async function saveTestFile(content, filePath) {
  const fs = require('fs').promises;
  
  try {
    // Ensure directory exists
    await ensureDirectoryExists(path.dirname(filePath));
    
    // Save the file
    await fs.writeFile(filePath, content, "utf8");
    
    // Get configuration for auto-open setting
    const configuration = vscode.workspace.getConfiguration("copilotTestGen");
    const autoOpen = configuration.get("autoOpenGenerated", true);
    
    if (autoOpen) {
      // Open the generated file
      const document = await vscode.workspace.openTextDocument(filePath);
      await vscode.window.showTextDocument(document);
    }
    
    const relativePath = vscode.workspace.asRelativePath(filePath);
    vscode.window.showInformationMessage(
      `Playwright test generated: ${relativePath}`,
      autoOpen ? undefined : "Open File"
    ).then(selection => {
      if (selection === "Open File") {
        vscode.workspace.openTextDocument(filePath).then(doc => {
          vscode.window.showTextDocument(doc);
        });
      }
    });
    
  } catch (error) {
    console.error('Error saving file:', error);
    vscode.window.showErrorMessage(`Failed to save test file: ${error.message}`);
    throw error;
  }
}

/**
 * Main command handler for generating tests
 */
async function handleGenerateTest() {
  const editor = vscode.window.activeTextEditor;
  
  if (!editor) {
    vscode.window.showErrorMessage("No active editor found. Please open a markdown file.");
    return;
  }

  // Check if it's a markdown file
  if (!editor.document.fileName.endsWith('.md')) {
    vscode.window.showWarningMessage("Please open a markdown (.md) file to generate tests.");
    return;
  }

  // Get the content
  const markdown = editor.document.getText();
  if (!markdown.trim()) {
    vscode.window.showWarningMessage("The markdown file is empty. Please add some content to generate a test.");
    return;
  }

  // Check for workspace folder
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!workspaceFolder) {
    vscode.window.showErrorMessage("No workspace folder found. Please open a folder first.");
    return;
  }

  try {
    // Get output file path
    const outputPath = await getOutputFilePath(workspaceFolder, editor.document.fileName);
    if (!outputPath) {
      return; // User cancelled
    }

    // Generate the test
    let generatedTest;
    try {
      generatedTest = await generateTestFromMarkdown(markdown);
    } catch (error) {
      console.warn('AI generation failed, creating fallback test:', error.message);
      vscode.window.showWarningMessage(
        `AI generation failed (${error.message}). Creating a fallback test template.`
      );
      generatedTest = await createFallbackTest(editor.document, error.message);
    }

    if (!generatedTest) {
      vscode.window.showErrorMessage("Failed to generate test content.");
      return;
    }

    // Save the generated test
    await saveTestFile(generatedTest, outputPath);
    
  } catch (error) {
    console.error('Error in handleGenerateTest:', error);
    vscode.window.showErrorMessage(`Error generating test: ${error.message}`);
  }
}

/**
 * Handle generating test from selected text
 */
async function handleGenerateTestFromSelection() {
  const editor = vscode.window.activeTextEditor;
  
  if (!editor) {
    vscode.window.showErrorMessage("No active editor found.");
    return;
  }

  const selection = editor.selection;
  if (selection.isEmpty) {
    vscode.window.showWarningMessage("No text selected. Please select some text to generate a test from.");
    return;
  }

  const selectedText = editor.document.getText(selection);
  if (!selectedText.trim()) {
    vscode.window.showWarningMessage("Selected text is empty.");
    return;
  }

  // Check for workspace folder
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!workspaceFolder) {
    vscode.window.showErrorMessage("No workspace folder found. Please open a folder first.");
    return;
  }

  try {
    // Get output file path
    const outputPath = await getOutputFilePath(workspaceFolder, editor.document.fileName);
    if (!outputPath) {
      return; // User cancelled
    }

    // Generate test from selection
    let generatedTest;
    try {
      generatedTest = await generateTestFromMarkdown(selectedText);
    } catch (error) {
      console.warn('AI generation failed, creating fallback test:', error.message);
      vscode.window.showWarningMessage(
        `AI generation failed (${error.message}). Creating a fallback test template.`
      );
      generatedTest = await createFallbackTest(editor.document, error.message);
    }

    if (!generatedTest) {
      vscode.window.showErrorMessage("Failed to generate test content.");
      return;
    }

    // Save the generated test
    await saveTestFile(generatedTest, outputPath);
    
  } catch (error) {
    console.error('Error in handleGenerateTestFromSelection:', error);
    vscode.window.showErrorMessage(`Error generating test: ${error.message}`);
  }
}

/**
 * Open extension settings
 */
async function handleOpenSettings() {
  vscode.commands.executeCommand("workbench.action.openSettings", "copilotTestGen");
}

/**
 * Extension activation function
 */
function activate(context) {
  console.log('🚀 Copilot Test Gen extension is now active!');

  // Register commands
  const commands = [
    vscode.commands.registerCommand("copilotTestGen.generateTest", handleGenerateTest),
    vscode.commands.registerCommand("copilotTestGen.generateTestFromSelection", handleGenerateTestFromSelection),
    vscode.commands.registerCommand("copilotTestGen.openSettings", handleOpenSettings)
  ];

  // Add all commands to subscriptions
  commands.forEach(command => context.subscriptions.push(command));

  // Register status bar item
  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.text = "$(beaker) Generate Test";
  statusBarItem.command = "copilotTestGen.generateTest";
  statusBarItem.tooltip = "Generate Playwright test from current markdown file";
  
  // Show status bar item only for markdown files
  vscode.window.onDidChangeActiveTextEditor((editor) => {
    if (editor && editor.document.fileName.endsWith('.md')) {
      statusBarItem.show();
    } else {
      statusBarItem.hide();
    }
  });

  // Show status bar item if current file is markdown
  if (vscode.window.activeTextEditor?.document.fileName.endsWith('.md')) {
    statusBarItem.show();
  }

  context.subscriptions.push(statusBarItem);

  console.log('✅ Copilot Test Gen extension activated successfully');
}

/**
 * Extension deactivation function
 */
function deactivate() {
  console.log('👋 Copilot Test Gen extension deactivated');
}

module.exports = { activate, deactivate };
