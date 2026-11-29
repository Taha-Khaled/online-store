namespace Store.Application.Products.Requests;

/// <summary>
/// Filters, sort and paging for the admin product list (contracts/api.md "GET /api/admin/products").
/// <see cref="Sort"/> is an <see cref="AdminProductSort"/> name, any letter case (research R4).
/// </summary>
public sealed record AdminProductListQuery
{
    public const int DefaultPageSize = 20;

    public string? Search { get; init; }

    public int? CategoryId { get; init; }

    public bool? Active { get; init; }

    public bool? Featured { get; init; }

    public bool? LowStock { get; init; }

    /// <summary>Null or omitted → <see cref="AdminProductSort.Newest"/>.</summary>
    public string? Sort { get; init; }

    public int Page { get; init; } = 1;

    public int PageSize { get; init; } = DefaultPageSize;
}
