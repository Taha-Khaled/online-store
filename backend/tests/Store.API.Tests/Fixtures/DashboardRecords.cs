namespace Store.API.Tests.Fixtures;

/// <summary>Test-local shape of the dashboard (contracts/api.md "Dashboard").</summary>
public sealed record DashboardStatusBody(int Pending, int Confirmed, int Shipped, int Delivered, int Cancelled);

public sealed record DashboardBestSellerBody(int ProductId, string ProductName, int UnitsSold);

public sealed record DashboardLowStockBody(int VariantId, string ProductName, string ColorName, string SizeName, string Sku, int Stock);

public sealed record DashboardBody(
    DateTime From,
    DateTime To,
    decimal TotalRevenue,
    int TotalOrders,
    DashboardStatusBody OrdersByStatus,
    List<DashboardBestSellerBody> BestSellers,
    List<DashboardLowStockBody> LowStockVariants);

public static class DashboardRecords
{
    public static async Task<DashboardBody> GetDashboardAsync(this HttpClient client, string query = "") =>
        await (await client.GetAsync($"/api/admin/dashboard{query}")).ReadOkAsync<DashboardBody>();
}
