namespace Store.Application.Lookups.Responses;

/// <summary>Data for building admin forms (contracts/api.md "GET /api/admin/lookups").</summary>
public sealed record LookupsResponse(
    IReadOnlyList<LookupColorResponse> Colors,
    IReadOnlyList<LookupSizeResponse> Sizes,
    IReadOnlyList<LookupCategoryResponse> Categories);

public sealed record LookupColorResponse(int Id, string Name, string Hex);

public sealed record LookupSizeResponse(int Id, string Name, int DisplayOrder);

public sealed record LookupCategoryResponse(int Id, string Name, string Slug, IReadOnlyList<LookupCategoryChildResponse> Children);

public sealed record LookupCategoryChildResponse(int Id, string Name, string Slug);
