namespace Store.Application.Categories.Requests;

/// <summary>Body of <c>PUT /api/admin/categories/{id}</c> (spec FR-027): the new name only.</summary>
public sealed record RenameCategoryRequest(string? Name);
