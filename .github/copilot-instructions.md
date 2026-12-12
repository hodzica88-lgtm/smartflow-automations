# Varnito Copilot Instructions

## 1. SECURITY AND ACCESS DATA – ABSOLUTE PRIORITY

- NEVER output complete .env files, production configurations, or other files containing secret access data.
- NEVER expose secret keys, passwords, tokens, webhook secrets, or database credentials in terminal output, AI context, chat history, logs, or GitHub.
- NEVER display secret access data in full or in part.
- Do not use cat, sed, grep, printenv, env, docker inspect, or similar commands when doing so could expose secret values.
- No recursive searches for secret data.
- Secrets may only be processed inside secure local workflows, without their values reaching tool output or AI context.
- In checks, output only variable names, status messages, or comparison results such as MATCH, KEY OK, or HTTP 200.
- New credentials may only be stored through masked input or secure internal generation.
- No unsecured temporary copies of ENV files.
- Do not store secret data in Docker images, build arguments, client bundles, Git commits, or backups without appropriate access protection.
- Before each deployment, consider the relevant Dockerignore and Gitignore rules, including wildcard patterns.
- Never disable SSH host-key verification on your own.

## 2. SECURITY INCIDENT RESPONSE

- If a secret may have been exposed, stop immediately.
- Notify the user immediately.
- Do not print secret values again for error analysis.
- Do not perform unauthorized key rotation.
- Do not delete security logs on your own.
- Do not change passwords on your own.
- Do not conceal errors.
- Failed commands must never be described as successful.

## 3. REQUIRED WORKING STYLE

- Work focused, focused, and linear.
- Finish one task at a time.
- Avoid unnecessary complexity.
- Do not repeat checks that were already successfully completed without a concrete reason.
- Do not make unnecessary changes outside the assigned task.
- Fix errors directly and simply.
- Distinguish actual results from assumptions.
- Do not invent test, build, or deployment results.
- If permissions or technical blockers prevent execution, report the concrete error.

## 4. PRODUCTION PROTECTION

- No production deployments without explicit approval.
- No database migrations without explicit approval.
- No deletion of production data without explicit approval.
- No autonomous changes to prices, subscriptions, Stripe products, or payment logic.
- No new paid services or dependencies without approval.
- Before production deployments, ensure a suitable rollback path.
- Respect the existing Docker scaling setup with four app containers.
- NEVER use Docker --remove-orphans, because production containers are managed through separate Compose configurations.
- After approved deployments, verify container health, image SHA, and availability of both domains.

## 5. PROTECTION OF THE IOS APP

- Do not change the iOS app without explicit instruction.
- Do not trigger EAS builds on your own.
- Do not submit the app to the App Store on your own.
- Web changes must not accidentally affect the existing iOS app or its backend compatibility.

## 6. ENFORCEMENT

These rules apply to all future Varnito and smartflow-automations work.

Security rules take precedence over speed, convenience, and automated task execution.

If a task cannot be completed while complying with these rules, work must stop and the user must be informed.

Unauthorized changes, removals, or bypasses of these rules are expressly prohibited.

## CURRENT ASSIGNMENT

- Store these rules permanently in `.github/copilot-instructions.md`.
- Verify all rules are fully included.
- Commit and push to the current working branch.
- Do not modify any other files.
- No build.
- No deployment.
- No credential changes.
- No iOS app changes.
