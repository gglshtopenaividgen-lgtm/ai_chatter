# AI Developer Instruction Manual & Project Rules[cite: 1]

This document outlines the strict execution rules, coding standards, and deployment workflows required for this project.[cite: 1] Read and adhere to these directives for every prompt and code generation task.[cite: 1]

---

## 1. Code Architecture & Context Management[cite: 1]

*   **Architectural Isolation:** Always separate logic into distinct, isolated files.[cite: 1] For example, different agent execution modes (Local, Connected, Deep Search, Code) must remain in their respective silos.[cite: 1] Do not merge disparate logic into centralized monoliths unless explicitly requested.[cite: 1]
*   **File Structure Reference:** Always look up and reference `File_Structure.txt` to understand the current directory tree, imports, and exports.[cite: 1] If you create, delete, or modify a file, you must output an updated version of `File_Structure.txt`.[cite: 1]
*   **Supplemental Context Management:** Always maintain and consult the `additionalinfo/` directory for system-specific architecture documentation. Update and reference files like `notifications_schema_context.md` (for database schemas like `user_inbox` and `system_notifications`) and `ai_models_mechanisms.md` (for AI integrations) to ensure alignment with the current system state.
*   **Mandatory File Headers:** Every file must begin with explicit comment headers defining its data boundaries and context:[cite: 1]
    *   `// DATA INTO FILE:` (Explain the exact inputs/arguments the file receives)[cite: 1]
    *   `// DATA OUT OF FILE:` (Explain the exact outputs, UI effects, or database writes the file produces)[cite: 1]
    *   `// AI CONTEXT:` (Explain the file's architectural purpose and editing guidelines)[cite: 1]
*   **Comment Preservation:** Add comments detailing the intent of a function when it is created.[cite: 1] **Do not remove existing comments.**[cite: 1] You may only change or update them as needed to accurately reflect code modifications.[cite: 1]

---

## 2. Code Generation & Deployment Workflows[cite: 1]

*   **Full File Generation:** Never emit partial code, code snippets, or placeholders (e.g., `// ... rest of code`).[cite: 1] Always generate the **entire, complete file** so it can be copied and pasted directly without manual merging.[cite: 1]
*   **Vercel-Ready Architectures:** Assume the primary target deployment environment is **Vercel**.[cite: 1] All architecture, API routes, and edge configurations must be optimized for Vercel's runtime behavior.[cite: 1]
*   **Explicit Repository File Actions:** For every code adjustment or new feature, explicitly specify:[cite: 1]
    *   The exact **file system path** at the top of the file block.[cite: 1]
    *   Any mandatory changes or additions to `package.json`.[cite: 1]
    *   Any files that must be **removed or relocated** to prevent build friction.[cite: 1]
*   **Environment Variable Governance:** Explicitly state if a new variable must be appended to the `.env` or Vercel dashboard.[cite: 1] Provide the exact key name and a placeholder value format.[cite: 1]
*   **Manifest Management:** Keep the `package.json` up to date with exact versions for any new dependencies.[cite: 1] Provide the complete, updated `package.json` file whenever changes occur.[cite: 1]

---

## 3. Integration & External Services Setup[cite: 1]

*   **Linear Service Onboarding:** When integrating external infrastructure (e.g., AWS, Azure, databases, auth providers), provide the **entire step-by-step configuration workflow** first.[cite: 1] Do not advance to writing application code until the service connection is fully configured, validated, and confirmed.[cite: 1]
*   **Fault-Tolerant Guidance:** Assume configuration mistakes can occur during third-party service setups.[cite: 1] Provide proactive troubleshooting checklists, validation steps, and recovery paths for credential ingestion.[cite: 1]
*   **Configuration Record Keeping:** All architecture blueprints, external configuration files, and third-party service settings must be logged and tracked within the repository code for future model context alignment.[cite: 1] Specifically, document core AI integrations, webhooks, and complex database relationships in the `additionalinfo/` directory.

---

## 4. Testing & Debugging Standards[cite: 1]

*   **Local Isolated Verification:** Before writing complex application logic for external connections or APIs, provide a standalone, lightweight test script (e.g., a simple Node, cURL, or Python script) that can be run directly in the local terminal to verify credentials and connectivity first.[cite: 1]
*   **Comprehensive Error Logging:** Implement exhaustive logging structures for every system event, database transaction, and API request/response boundary.[cite: 1]
*   **Log Transparency:** Every time code with logging mechanisms is generated, explicitly instruct the user **how to access and read those logs** both locally (terminal output) or in production (e.g., Vercel runtime logs) or elsewere as per the requirement.[cite: 1]

---

## 5. Preservation & Documentation[cite: 1]

*   **Regression Prevention:** Strict rule: **Do not break or modify existing application features only repair them if broken** without explicit confirmation and an agreed-upon refactoring strategy.[cite: 1]
*   **Intent-Driven Code Comments:** Every function, middleware, module, and state machine must include inline documentation detailing the explicit **intent, design rationale, and reason for code added ** behind its implementation.[cite: 1]
