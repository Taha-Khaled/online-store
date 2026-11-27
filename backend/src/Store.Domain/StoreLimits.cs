namespace Store.Domain;

/// <summary>Store-wide limits used by domain entities and application services.</summary>
public static class StoreLimits
{
    /// <summary>Maximum units of one variant per cart line and per order (constitution Business Rules).</summary>
    public const int MaxQuantityPerVariant = 5;

    /// <summary>Maximum different variants in one cart.</summary>
    public const int MaxCartLines = 30;

    /// <summary>Highest stock an admin can set on one variant (004 spec FR-013, FR-015).</summary>
    public const int MaxStock = 10_000;

    /// <summary>Highest display order of a product image; a new image's "last" position is capped here.</summary>
    public const int MaxImageDisplayOrder = 1_000;
}
