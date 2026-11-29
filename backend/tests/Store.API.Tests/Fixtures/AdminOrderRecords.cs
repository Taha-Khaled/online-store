using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;

namespace Store.API.Tests.Fixtures;

/// <summary>Test-local shapes of the admin order responses (contracts/api.md "Orders").</summary>
public sealed record AdminOrderSummaryBody(
    int Id,
    string OrderNumber,
    string Status,
    string CustomerName,
    string CustomerEmail,
    int ItemCount,
    decimal Total,
    DateTime CreatedAt);

public sealed record AdminOrderPage(List<AdminOrderSummaryBody> Items, int Page, int PageSize, int TotalCount, int TotalPages);

public sealed record AdminOrderCustomerBody(int Id, string FullName, string Email, string Phone);

public sealed record AdminOrderLineBody(
    int ProductVariantId,
    string ProductName,
    string ColorName,
    string SizeName,
    decimal UnitPrice,
    int Quantity,
    decimal LineTotal);

public sealed record AdminOrderBody(
    int Id,
    string OrderNumber,
    string Status,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    AdminOrderCustomerBody Customer,
    string ShippingName,
    string ShippingPhone,
    string City,
    string AddressLine,
    string? Notes,
    List<AdminOrderLineBody> Items,
    decimal Subtotal,
    decimal ShippingFee,
    decimal Total,
    List<string> AllowedNextStatuses);

public static class AdminOrderRecords
{
    /// <summary>The id of a seeded order, found by its number.</summary>
    public static async Task<int> OrderIdAsync(this StoreApiFactory factory, string orderNumber)
    {
        await using var context = factory.CreateDbContext();
        return await context.Orders.Where(order => order.OrderNumber == orderNumber).Select(order => order.Id).SingleAsync();
    }

    /// <summary>The id of a seeded variant, found by product slug, color and size.</summary>
    public static async Task<int> SeededVariantIdAsync(this StoreApiFactory factory, string productSlug, string color, string size)
    {
        await using var context = factory.CreateDbContext();
        return await context.ProductVariants
            .Where(variant => variant.Product.Slug == productSlug && variant.Color.Name == color && variant.Size.Name == size)
            .Select(variant => variant.Id)
            .SingleAsync();
    }

    public static async Task<int> StockOfAsync(this StoreApiFactory factory, int variantId)
    {
        await using var context = factory.CreateDbContext();
        return await context.ProductVariants.Where(variant => variant.Id == variantId).Select(variant => variant.Stock).SingleAsync();
    }

    public static async Task<string> StatusOfAsync(this StoreApiFactory factory, int orderId)
    {
        await using var context = factory.CreateDbContext();
        return (await context.Orders.Where(order => order.Id == orderId).Select(order => order.Status).SingleAsync()).ToString();
    }

    public static Task<HttpResponseMessage> ChangeStatusAsync(this HttpClient client, int orderId, object? status) =>
        client.PatchAsJsonAsync($"/api/admin/orders/{orderId}/status", new { status });

    public static async Task<AdminOrderPage> GetAdminOrdersAsync(this HttpClient client, string query = "") =>
        await (await client.GetAsync($"/api/admin/orders{query}")).ReadOkAsync<AdminOrderPage>();
}
