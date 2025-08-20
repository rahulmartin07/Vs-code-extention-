# Copilot Test Generator (OpenAI)

A VS Code extension that automatically generates Playwright test files from Gherkin markdown specifications using OpenAI GPT models.

## Features

- 🤖 **OpenAI-Powered Generation**: Uses OpenAI GPT models to convert Gherkin scenarios to Playwright tests
- 📝 **Auto-Generation**: Automatically generates tests when you save `.test.md` files
- 🎯 **Smart Templates**: Falls back to intelligent templates when AI is unavailable
- 🔧 **Configurable**: Support for JavaScript/TypeScript output, multiple GPT models, and custom settings
- 🎨 **Syntax Highlighting**: Enhanced support for `.test.md` files
- ⚡ **Manual Triggers**: Generate tests on-demand via commands or context menu
- 🎛️ **Model Selection**: Choose between GPT-4, GPT-4 Turbo, or GPT-3.5 Turbo
- 🌡️ **Temperature Control**: Adjust AI creativity/consistency

## Installation

1. Install the extension from the VS Code marketplace (when published)
2. Or install from VSIX file: `code --install-extension copilot-test-gen-0.0.1.vsix`

## Setup

### 1. Get an OpenAI API Key

1. Go to [OpenAI API Keys](https://platform.openai.com/api-keys)
2. Sign in or create an account
3. Click "Create new secret key"
4. Copy the key (starts with `sk-`)

### 2. Configure the Extension

**Option A: VS Code Settings**
1. Open VS Code Settings (`Ctrl+,` or `Cmd+,`)
2. Search for "Copilot Test Gen"
3. Paste your API key in the "Openai Api Key" field
4. Optionally configure other settings like model and temperature

**Option B: Command Palette**
1. Open Command Palette (`Ctrl+Shift+P` or `Cmd+Shift+P`)
2. Run "Copilot Test Gen: Configure OpenAI API Key"
3. Enter your API key

**Option C: Environment Variable**
Set `OPENAI_API_KEY` in your environment or `.env` file

## Usage

### Auto-Generation (Default)

1. Create a file with `.test.md` extension
2. Write your Gherkin scenarios
3. Save the file (`Ctrl+S` or `Cmd+S`)
4. The extension automatically generates a corresponding `.spec.js` file

### Manual Generation

1. Open a `.test.md` file
2. Use one of these methods:
   - **Command Palette**: Run "Copilot Test Gen: Generate Playwright Test"
   - **Right-click**: Select "Generate Playwright Test" from context menu
   - **Editor Title**: Click the beaker icon in the editor toolbar

## Example

Create `login.test.md`:

```gherkin
# Login Feature

## Scenario: Successful login
Given I am on the login page
When I enter valid credentials
Then I should be redirected to dashboard

## Scenario: Invalid credentials
Given I am on the login page  
When I enter invalid credentials
Then I should see an error message

## Scenario: Password reset
Given I am on the login page
When I click "Forgot Password"
And I enter my email address
Then I should see a password reset confirmation
```

Save the file and get `login.spec.js`:

```javascript
const { test, expect } = require('@playwright/test');

test('Successful login', async ({ page }) => {
  await page.goto('https://example.com');
  
  // Navigate to login page
  await page.click('[data-testid="login-button"]');
  
  // Enter valid credentials
  await page.fill('[data-testid="username"]', 'user@example.com');
  await page.fill('[data-testid="password"]', 'validpassword');
  await page.click('[data-testid="submit-button"]');
  
  // Should be redirected to dashboard
  await expect(page).toHaveURL(/.*dashboard/);
  await expect(page.locator('[data-testid="welcome-message"]')).toBeVisible();
});

test('Invalid credentials', async ({ page }) => {
  await page.goto('https://example.com');
  
  // Navigate to login page
  await page.click('[data-testid="login-button"]');
  
  // Enter invalid credentials
  await page.fill('[data-testid="username"]', 'invalid@example.com');
  await page.fill('[data-testid="password"]', 'wrongpassword');
  await page.click('[data-testid="submit-button"]');
  
  // Should see error message
  await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
  await expect(page.locator('[data-testid="error-message"]')).toContainText('Invalid credentials');
});

test('Password reset', async ({ page }) => {
  await page.goto('https://example.com');
  
  // Navigate to login page
  await page.click('[data-testid="login-button"]');
  
  // Click forgot password
  await page.click('[data-testid="forgot-password-link"]');
  
  // Enter email address
  await page.fill('[data-testid="email-input"]', 'user@example.com');
  await page.click('[data-testid="reset-button"]');
  
  // Should see confirmation
  await expect(page.locator('[data-testid="reset-confirmation"]')).toBeVisible();
  await expect(page.locator('[data-testid="reset-confirmation"]')).toContainText('password reset');
});
```

## Configuration

| Setting | Description | Default |
|---------|-------------|---------|
| `copilotTestGen.openaiApiKey` | OpenAI API Key | `""` |
| `copilotTestGen.openaiModel` | OpenAI model (gpt-4, gpt-4-turbo, gpt-3.5-turbo) | `"gpt-3.5-turbo"` |
| `copilotTestGen.outputLanguage` | Output language (JavaScript/TypeScript) | `"JavaScript"` |
| `copilotTestGen.autoGenerate` | Auto-generate on save | `true` |
| `copilotTestGen.baseUrl` | Default base URL for tests | `"https://example.com"` |
| `copilotTestGen.temperature` | AI temperature (0-2, lower = more consistent) | `0.3` |

## Model Recommendations

- **GPT-3.5 Turbo**: Fast and cost-effective, good for simple tests
- **GPT-4**: Better understanding of complex scenarios
- **GPT-4 Turbo**: Latest model with improved performance and larger context

## Commands

| Command | Description |
|---------|-------------|
| `Copilot Test Gen: Generate Playwright Test` | Generate test from current .test.md file |
| `Copilot Test Gen: Configure OpenAI API Key` | Set up your OpenA