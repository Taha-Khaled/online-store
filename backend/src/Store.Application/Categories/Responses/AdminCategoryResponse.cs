namespace Store.Application.Categories.Responses;

/// <summary>A category as the admin sees it (contracts/api.md "AdminCategory"); no parent → top level.</summary>
public sealed record AdminCategoryResponse(int Id, string Name, string Slug, int? ParentId);
