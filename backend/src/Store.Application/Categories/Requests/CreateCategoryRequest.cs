namespace Store.Application.Categories.Requests;

/// <summary>Body of <c>POST /api/admin/categories</c> (spec FR-026): no parent → top level.</summary>
public sealed record CreateCategoryRequest(string? Name, int? ParentId);
