using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;

namespace Store.API.Tests.Fixtures;

/// <summary>Test-local shapes of the admin product responses (contracts/api.md "AdminProductDetails").</summary>
public sealed record AdminCategoryBody(int Id, string Name, string? ParentName);

public sealed record AdminVariantBody(int Id, int ColorId, string ColorName, int SizeId, string SizeName, string Sku, int Stock, string Version);

public sealed record AdminImageBody(int Id, string Url, int? ColorId, string? ColorName, int DisplayOrder, bool IsMain);

public sealed record AdminProductBody(
    int Id,
    string Name,
    string Slug,
    string Description,
    decimal Price,
    AdminCategoryBody Category,
    bool IsActive,
    bool IsFeatured,
    DateTime CreatedAt,
    List<AdminVariantBody> Variants,
    List<AdminImageBody> Images);

public sealed record AdminListCategoryBody(int Id, string Name);

public sealed record AdminProductListItemBody(
    int Id,
    string Name,
    string Slug,
    AdminListCategoryBody Category,
    decimal Price,
    bool IsActive,
    bool IsFeatured,
    int VariantCount,
    int TotalStock,
    string? MainImageUrl,
    bool HasLowStock);

public sealed record AdminProductPage(List<AdminProductListItemBody> Items, int Page, int PageSize, int TotalCount, int TotalPages);

public static class AdminRecords
{
    public static async Task<AdminProductPage> GetAdminProductsAsync(this HttpClient client, string query = "") =>
        await (await client.GetAsync($"/api/admin/products{query}")).ReadOkAsync<AdminProductPage>();

    public static async Task<int> CategoryIdAsync(this StoreApiFactory factory, string slug)
    {
        await using var context = factory.CreateDbContext();
        return await context.Categories.Where(category => category.Slug == slug).Select(category => category.Id).SingleAsync();
    }

    public static async Task<int> ProductIdAsync(this StoreApiFactory factory, string slug)
    {
        await using var context = factory.CreateDbContext();
        return await context.Products.Where(product => product.Slug == slug).Select(product => product.Id).SingleAsync();
    }

    public static async Task<int> ColorIdAsync(this StoreApiFactory factory, string name)
    {
        await using var context = factory.CreateDbContext();
        return await context.Colors.Where(color => color.Name == name).Select(color => color.Id).SingleAsync();
    }

    public static async Task<int> SizeIdAsync(this StoreApiFactory factory, string name)
    {
        await using var context = factory.CreateDbContext();
        return await context.Sizes.Where(size => size.Name == name).Select(size => size.Id).SingleAsync();
    }

    public static Task<HttpResponseMessage> AddVariantAsync(this HttpClient client, int productId, int colorId, int sizeId, int stock) =>
        client.PostAsJsonAsync($"/api/admin/products/{productId}/variants", new { colorId, sizeId, stock });

    public static Task<HttpResponseMessage> PutStockAsync(this HttpClient client, int variantId, int stock, string version) =>
        client.PutAsJsonAsync($"/api/admin/variants/{variantId}", new { stock, version });

    public static object ProductBody(string name, int categoryId, string? slug = null, decimal price = 500m) => new
    {
        name,
        slug,
        description = "Test product",
        price,
        categoryId,
        isFeatured = false
    };

    public static Task<HttpResponseMessage> PatchImageAsync(this HttpClient client, int imageId, object body) =>
        client.PatchAsJsonAsync($"/api/admin/images/{imageId}", body);

    public static Task<HttpResponseMessage> PutProductAsync(this HttpClient client, int productId, object body) =>
        client.PutAsJsonAsync($"/api/admin/products/{productId}", body);

    public static Task<HttpResponseMessage> CreateProductAsync(this HttpClient client, object body) =>
        client.PostAsJsonAsync("/api/admin/products", body);

    /// <summary>Creates a product in the given category and returns its details.</summary>
    public static async Task<AdminProductBody> CreateProductOkAsync(this HttpClient client, string name, int categoryId) =>
        await (await client.CreateProductAsync(ProductBody(name, categoryId))).ReadOkAsync<AdminProductBody>();

    public static Task<HttpResponseMessage> SetActiveAsync(this HttpClient client, int productId, bool active) =>
        client.PatchAsJsonAsync($"/api/admin/products/{productId}/status", new { active });
}
