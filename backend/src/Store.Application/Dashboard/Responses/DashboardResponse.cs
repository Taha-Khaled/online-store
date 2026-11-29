namespace Store.Application.Dashboard.Responses;

/// <summary>
/// The dashboard for a range (contracts/api.md "Dashboard"): the resolved range plus the figures of
/// <c>dbo.sp_GetDashboardStats</c> (001 contract).
/// </summary>
public sealed record DashboardResponse(
    DateTime From,
    DateTime To,
    decimal TotalRevenue,
    int TotalOrders,
    DashboardOrdersByStatus OrdersByStatus,
    IReadOnlyList<DashboardBestSeller> BestSellers,
    IReadOnlyList<DashboardLowStockVariant> LowStockVariants);

/// <summary>The single JSON object the procedure returns (001 contract "Result").</summary>
public sealed record DashboardStats(
    decimal TotalRevenue,
    int TotalOrders,
    DashboardOrdersByStatus OrdersByStatus,
    IReadOnlyList<DashboardBestSeller> BestSellers,
    IReadOnlyList<DashboardLowStockVariant> LowStockVariants);

public sealed record DashboardOrdersByStatus(int Pending, int Confirmed, int Shipped, int Delivered, int Cancelled);

public sealed record DashboardBestSeller(int ProductId, string ProductName, int UnitsSold);

public sealed record DashboardLowStockVariant(int VariantId, string ProductName, string ColorName, string SizeName, string Sku, int Stock);
