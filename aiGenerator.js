const vscode = require("vscode");
const OpenAI = require("openai");
const path = require("path");
const fs = require("fs");

// Try to load .env file manually for VS Code extensions
function loadEnvFile() {
  try {
    // Try to find .env file in extension directory
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8');
      const lines = envContent.split('\n');
      
      lines.forEach(line => {
        const [key, value] = line.split('=');
        if (key && value) {
          process.env[key.trim()] = value.trim();
        }
      });
      
      console.log('✅ .env file loaded successfully');
    } else {
      console.log('⚠️ .env file not found at:', envPath);
    }
  } catch (error) {
    console.log('⚠️ Could not load .env file:', error.message);
  }
}

// Load environment variables
loadEnvFile();

/**
 * AI Generator for Playwright Tests
 * Converts Gherkin Markdown to Playwright test code
 */
class AIGenerator {
  constructor() {
    this.client = null;
  }

  /**
   * Initialize OpenAI client with API key
   * @returns {OpenAI|null} OpenAI client instance or null if no API key
   */
  getClient() {
    if (this.client) return this.client;

    const configuration = vscode.workspace.getConfiguration("copilotTestGen");
    const settingsApiKey = configuration.get("openaiApiKey");
    const envApiKey = process.env.OPENAI_API_KEY;
    
    // TEMPORARY: Hardcode your API key here for testing
    // const hardcodedApiKey = "sk-your-api-key-here"; // Uncomment and add your key
    
    // Debug logging
    console.log("🔍 API Key Debug:");
    console.log("  - Settings API Key:", settingsApiKey ? `Found (${settingsApiKey.length} chars)` : "Not found");
    console.log("  - Environment API Key:", envApiKey ? `Found (${envApiKey.length} chars)` : "Not found");
    console.log("  - Extension directory:", __dirname);

    // Try different sources
    const apiKey = settingsApiKey || envApiKey; // || hardcodedApiKey;

    if (!apiKey) {
      console.log("❌ No API key found in any location");
      return null;
    }

    console.log("✅ Using API key from:", settingsApiKey ? "VS Code settings" : "environment variable");
    
    try {
      this.client = new OpenAI({ apiKey });
      console.log("✅ OpenAI client created successfully");
      return this.client;
    } catch (error) {
      console.error("❌ Failed to create OpenAI client:", error.message);
      return null;
    }
  }

  /**
   * Get generation options from VS Code configuration
   * @returns {Object} Generation options
   */
  getGenerationOptions() {
    const configuration = vscode.workspace.getConfiguration("copilotTestGen");
    return {
      model: configuration.get("model") || "gpt-4o-mini",
      temperature: configuration.get("temperature") || 0.2,
      maxTokens: configuration.get("maxTokens") || 2000,
      includeComments: configuration.get("includeComments", true)
    };
  }

  /**
   * Build the system prompt for test generation
   * @param {Object} options - Generation options
   * @returns {string} System prompt
   */
  buildSystemPrompt(options) {
    let prompt = `You are an expert test automation engineer specializing in Playwright. 
Convert Markdown test specifications into well-structured, maintainable Playwright test code.

Requirements:
- Use modern Playwright syntax with proper async/await
- Include proper test structure with describe/test blocks
- Add meaningful assertions using expect()
- Handle page navigation and element interactions properly
- Use descriptive test names that reflect the test purpose
- Follow Playwright best practices for element selectors
- Include proper error handling where appropriate
- Use page.locator() for element selection
- Add proper waits for dynamic content`;

    if (options.includeComments) {
      prompt += `
- Add clear comments explaining complex interactions
- Include inline documentation for test steps`;
    }

    prompt += `

Example structure:
\`\`\`javascript
const { test, expect } = require('@playwright/test');

test.describe('Feature Name', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('https://example.com');
  });

  test('should perform specific action', async ({ page }) => {
    // Navigate and interact with elements
    await page.locator('[data-testid="element"]').click();
    
    // Add assertions
    await expect(page.locator('.result')).toBeVisible();
  });
});
\`\`\``;

    return prompt;
  }

  /**
   * Build the user prompt for test generation
   * @param {string} markdown - Markdown content
   * @returns {string} User prompt
   */
  buildUserPrompt(markdown) {
    return `Convert this Markdown test specification into Playwright test code:

${markdown}

Please ensure the generated test is:
1. Complete and runnable
2. Uses proper Playwright syntax
3. Includes appropriate assertions
4. Has meaningful test descriptions
5. Follows the structure and requirements specified above`;
  }

  /**
   * Validate generated test code
   * @param {string} testCode - Generated test code
   * @throws {Error} If validation fails
   */
  validateGeneratedTest(testCode) {
    if (!testCode || testCode.trim().length < 50) {
      throw new Error("Generated test appears to be too short or empty");
    }

    // Check for essential Playwright patterns
    const requiredPatterns = [
      { pattern: /test\s*\(/, description: "test blocks" },
      { pattern: /expect\s*\(/, description: "assertions" }
    ];

    const missingPatterns = requiredPatterns.filter(({ pattern }) => !pattern.test(testCode));
    
    if (missingPatterns.length > 0) {
      console.warn(`⚠️ Generated test may be missing: ${missingPatterns.map(p => p.description).join(', ')}`);
    }

    // Check for potential issues
    if (!testCode.includes('await')) {
      console.warn('⚠️ Generated test may be missing async/await operations');
    }
  }
}

// Create singleton instance
const aiGenerator = new AIGenerator();

/**
 * Generate Playwright test from Markdown content
 * @param {string} markdown - The markdown content
 * @param {Object} customOptions - Custom generation options
 * @returns {Promise<string>} Generated test code
 */
async function generateTestFromMarkdown(markdown, customOptions = {}) {
  if (!markdown || markdown.trim().length === 0) {
    throw new Error("Markdown content is required and cannot be empty");
  }

  const client = aiGenerator.getClient();
  if (!client) {
    const result = await vscode.window.showErrorMessage(
      "OpenAI API key is not set. Please configure it in VS Code settings or environment variables.",
      "Open Settings",
      "Learn More"
    );
    
    if (result === "Open Settings") {
      vscode.commands.executeCommand("workbench.action.openSettings", "copilotTestGen.openaiApiKey");
    } else if (result === "Learn More") {
      vscode.env.openExternal(vscode.Uri.parse("https://platform.openai.com/api-keys"));
    }
    
    throw new Error("OpenAI API key not configured");
  }

  const options = { ...aiGenerator.getGenerationOptions(), ...customOptions };

  // Show progress indicator
  return vscode.window.withProgress({
    location: vscode.ProgressLocation.Notification,
    title: "Generating Playwright test...",
    cancellable: true
  }, async (progress, token) => {
    try {
      progress.report({ increment: 10, message: "Preparing request..." });

      const systemPrompt = aiGenerator.buildSystemPrompt(options);
      const userPrompt = aiGenerator.buildUserPrompt(markdown);

      if (token.isCancellationRequested) {
        throw new Error("Generation cancelled by user");
      }

      progress.report({ increment: 20, message: "Sending request to OpenAI..." });

      const response = await client.chat.completions.create({
        model: options.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: options.temperature,
        max_tokens: options.maxTokens,
      });

      if (token.isCancellationRequested) {
        throw new Error("Generation cancelled by user");
      }

      progress.report({ increment: 60, message: "Processing response..." });

      const generatedTest = response.choices[0]?.message?.content;
      
      if (!generatedTest) {
        throw new Error("No content generated from OpenAI");
      }

      // Clean up the response (remove markdown code blocks if present)
      let cleanedTest = generatedTest.trim();
      if (cleanedTest.startsWith('```javascript') || cleanedTest.startsWith('```js')) {
        cleanedTest = cleanedTest.replace(/^```(?:javascript|js)\n/, '').replace(/\n```$/, '');
      } else if (cleanedTest.startsWith('```')) {
        cleanedTest = cleanedTest.replace(/^```\n/, '').replace(/\n```$/, '');
      }

      // Validate the generated test
      aiGenerator.validateGeneratedTest(cleanedTest);

      progress.report({ increment: 100, message: "Test generated successfully!" });
      
      return cleanedTest;

    } catch (error) {
      console.error("Error generating test:", error);
      
      // Handle specific OpenAI errors
      let errorMessage = "Error generating test: ";
      
      if (error.code === 'insufficient_quota') {
        errorMessage += "OpenAI API quota exceeded. Please check your billing settings.";
      } else if (error.status === 401) {
        errorMessage += "Invalid API key. Please check your OpenAI API key configuration.";
      } else if (error.status === 429) {
        errorMessage += "Rate limit exceeded. Please try again in a few moments.";
      } else if (error.status === 503) {
        errorMessage += "OpenAI service is temporarily unavailable. Please try again later.";
      } else if (error.message.includes("cancelled")) {
        errorMessage = "Test generation was cancelled.";
      } else {
        errorMessage += error.message || "Unknown error occurred";
      }
      
      throw new Error(errorMessage);
    }
  });
}

/**
 * Create fallback test when AI generation fails
 * @param {Object} document - VS Code document object
 * @param {string} reason - Reason for fallback
 * @returns {Promise<string>} Fallback test content
 */
async function createFallbackTest(document, reason = "AI generation failed") {
  const fileName = document.fileName.split(/[\\/]/).pop();
  const baseName = path.basename(fileName, path.extname(fileName));
  const timestamp = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
  
  // Get the original content for reference
  const originalContent = document.getText();
  const contentPreview = originalContent.length > 500 
    ? originalContent.substring(0, 500) + "..."
    : originalContent;

  const fallbackTest = `// Fallback test generated for ${fileName}
// Generated on: ${timestamp}
// Reason: ${reason}
// Original content length: ${originalContent.length} characters

const { test, expect } = require('@playwright/test');

test.describe('${baseName} - Generated Test Suite', () => {
  test.beforeEach(async ({ page }) => {
    // TODO: Add your base URL and navigation
    // await page.goto('https://your-app-url.com');
  });

  test.afterEach(async ({ page }) => {
    // Clean up after each test if needed
    await page.close();
  });

  test('should implement test based on specification', async ({ page }) => {
    // TODO: Implement test steps based on the specification below
    
    /*
    Original specification:
${contentPreview.split('\n').map(line => `    ${line}`).join('\n')}
    */

    // Example test structure - replace with actual implementation
    // await page.locator('[data-testid="your-element"]').click();
    // await expect(page.locator('.result')).toBeVisible();
    
    // Placeholder assertion to make test runnable
    expect(true).toBe(true);
    
    // TODO: Add your actual test assertions here
    console.log('Fallback test executed - please implement actual test logic');
  });

  test('should handle error cases', async ({ page }) => {
    // TODO: Add error handling tests
    expect(true).toBe(true);
  });
});

/*
Next steps:
1. Replace the placeholder URL in beforeEach with your application URL
2. Implement actual test steps based on your specification
3. Add proper assertions using expect()
4. Consider adding more specific test cases
5. Remove this comment block when implementation is complete
*/`;

  return fallbackTest;
}

module.exports = {
  generateTestFromMarkdown,
  createFallbackTest
};