# Open questions

1. How does Aro determine that one domain and one output are clear without
   becoming a semantic planner?
2. What minimum structured data must the Planning specialist return?
3. What minimum structured data must the Preflight Judge return?
4. Does `CLARIFICATION_REQUIRED` return to the user or to the Planning
   specialist first?
5. Does the Generalist follow the same planning and preflight flow?
6. What makes a plan “too complex” for preflight?
7. When may the Planning specialist split a request before assigning domains?
8. What exact metrics should Aro collect from each transition?
9. What constitutes a missing-agent report, and where is it recorded?
10. Which operations require human approval before substantive work?
11. How are asynchronous planner and judge results correlated and recovered
    after a host restart?
12. How does the versioned domain governance process add, rename, deprecate,
    or split a domain?
13. What catalog fields can be automatically discovered, and which require
    governed or user-supplied metadata?
14. Does automatic classification remain advisory and avoid granting trust or
    permissions?
15. What is the standard permission profile for each Aro base domain agent?
16. Which target VS Code/Copilot versions support native Skills-over-MCP
    discovery and loading?
17. If native support is absent, should Aro provide no shim and rely only on
    host-supported skill sources?
18. What identity, version, and digest fields uniquely identify a skill across
    local, plugin, agent, and MCP sources?
19. Which agent and skill signature formats can the target host verify
    natively?
20. How should Aro respond when a Copilot-observed artifact digest differs
    from the catalog-approved digest?
