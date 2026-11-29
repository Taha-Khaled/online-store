using Store.Application.Products.Requests;
using Store.Domain.Entities;

namespace Store.Application.Products.Services;

/// <summary>Filters and sort orders of the admin product list (research R4).</summary>
public static class AdminProductQueryExtensions
{
    /// <summary>
    /// Applies the validated filters. Search is a case-insensitive partial match on name, slug or any
    /// variant SKU; low stock means a variant with stock 1 to <paramref name="lowStockThreshold"/>.
    /// Each boolean filter keeps the products where the condition equals the given value.
    /// </summary>
    public static IQueryable<Product> ApplyAdminFilters(this IQueryable<Product> products, AdminProductListQuery query, int lowStockThreshold)
    {
        var term = query.Search?.ToLowerInvariant();
        if (!string.IsNullOrEmpty(term))
        {
            products = products.Where(product =>
                product.Name.ToLower().Contains(term)
                || product.Slug.ToLower().Contains(term)
                || product.Variants.Any(variant => variant.Sku.ToLower().Contains(term)));
        }

        if (query.CategoryId is { } categoryId)
        {
            products = products.Where(product => product.CategoryId == categoryId);
        }

        if (query.Active is { } active)
        {
            products = products.Where(product => product.IsActive == active);
        }

        if (query.Featured is { } featured)
        {
            products = products.Where(product => product.IsFeatured == featured);
        }

        if (query.LowStock is { } lowStock)
        {
            products = products.Where(product =>
                product.Variants.Any(variant => variant.Stock >= 1 && variant.Stock <= lowStockThreshold) == lowStock);
        }

        return products;
    }

    /// <summary>Fixed sort chains, each ending with the id as tiebreaker.</summary>
    public static IOrderedQueryable<Product> ApplyAdminSort(this IQueryable<Product> products, AdminProductSort sort) => sort switch
    {
        AdminProductSort.NameAsc => products.OrderBy(product => product.Name).ThenBy(product => product.Id),
        AdminProductSort.NameDesc => products.OrderByDescending(product => product.Name).ThenBy(product => product.Id),
        AdminProductSort.PriceAsc => products.OrderBy(product => product.Price).ThenBy(product => product.Id),
        AdminProductSort.PriceDesc => products.OrderByDescending(product => product.Price).ThenBy(product => product.Id),
        _ => products.OrderByDescending(product => product.CreatedAt).ThenByDescending(product => product.Id)
    };
}
