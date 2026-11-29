using System.Net;
using System.Net.Http.Headers;
using Microsoft.AspNetCore.Hosting;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US6 and AC 12: the dashboard on the seeded store (spec FR-036–FR-038; research R12). ORD-0008 is
/// seeded at exactly the seed time and <c>to</c> is exclusive, so this class moves its own clock 1
/// minute past the seed time before the default range is used. Own database and clock.
/// </summary>
public class AdminDashboardTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private static readonly DateTime SeedTime = MutableTimeProvider.SeedTime.UtcDateTime;

    internal static readonly string[] LowStock =
    [
        "Classic Cotton T-Shirt/Black/M/MTS-001-BLK-M/1",
        "Leather Derby Shoes/Brown/44/SFM-015-BRN-44/1",
        "Floral Midi Dress/Red/S/WDR-007-RED-S/2",
        "Everyday White Sneakers/White/43/SSN-013-WHT-43/3"
    ];

    [Fact]
    public async Task DefaultRange_OneMinuteAfterSeeding_ReturnsTheContractValues()
    {
        var now = MoveClockPastSeedTime();
        using var admin = await factory.LoginAdminAsync();

        var dashboard = await admin.GetDashboardAsync();

        dashboard.To.ShouldBe(now);
        dashboard.From.ShouldBe(now.AddDays(-30));
        dashboard.TotalRevenue.ShouldBe(5200m);
        dashboard.TotalOrders.ShouldBe(8);
        dashboard.OrdersByStatus.ShouldBe(new DashboardStatusBody(2, 1, 1, 3, 1));
        dashboard.BestSellers.Select(seller => (seller.ProductName, seller.UnitsSold)).ShouldBe(
        [
            ("Classic Cotton T-Shirt", 4),
            ("Basic Ribbed Top", 3),
            ("Classic Denim Jeans", 1),
            ("Everyday Slides", 1),
            ("Everyday White Sneakers", 1)
        ]);
        dashboard.BestSellers[0].ProductId.ShouldBe(await factory.ProductIdAsync("classic-cotton-t-shirt"));
        Describe(dashboard.LowStockVariants).ShouldBe(LowStock);
        dashboard.LowStockVariants[0].VariantId.ShouldBe(await factory.SeededVariantIdAsync("classic-cotton-t-shirt", "Black", "M"));
    }

    [Fact]
    public async Task OnlyFrom_ToDefaultsToNow()
    {
        var now = MoveClockPastSeedTime();
        using var admin = await factory.LoginAdminAsync();

        var dashboard = await admin.GetDashboardAsync("?from=2026-11-14T12:00:00Z");

        dashboard.From.ShouldBe(SeedTime.AddDays(-10));
        dashboard.To.ShouldBe(now);
        dashboard.TotalOrders.ShouldBe(4);
    }

    [Fact]
    public async Task OnlyTo_FromIs30DaysEarlier()
    {
        using var admin = await factory.LoginAdminAsync();

        var dashboard = await admin.GetDashboardAsync("?to=2026-11-20T12:00:00Z");

        dashboard.To.ShouldBe(SeedTime.AddDays(-4));
        dashboard.From.ShouldBe(SeedTime.AddDays(-34));
        // ORD-0001 … ORD-0006 (28 to 5 days ago); ORD-0007 and ORD-0008 are after `to`.
        dashboard.TotalOrders.ShouldBe(6);
    }

    [Fact]
    public async Task RangeWithoutOrders_GivesZerosAndNoBestSellers_ButTheLowStockList()
    {
        using var admin = await factory.LoginAdminAsync();

        var dashboard = await admin.GetDashboardAsync("?from=2026-11-25T12:00:00Z&to=2026-11-26T12:00:00Z");

        dashboard.TotalRevenue.ShouldBe(0m);
        dashboard.TotalOrders.ShouldBe(0);
        dashboard.OrdersByStatus.ShouldBe(new DashboardStatusBody(0, 0, 0, 0, 0));
        dashboard.BestSellers.ShouldBeEmpty();
        Describe(dashboard.LowStockVariants).ShouldBe(LowStock);
    }

    [Fact]
    public async Task OffsetDates_AreReadAsUtc()
    {
        using var admin = await factory.LoginAdminAsync();

        var dashboard = await admin.GetDashboardAsync("?from=2026-11-25T14:00:00%2B02:00&to=2026-11-26T14:00:00%2B02:00");

        dashboard.From.ShouldBe(SeedTime.AddDays(1));
        dashboard.To.ShouldBe(SeedTime.AddDays(2));
    }

    [Fact]
    public async Task Exactly366Days_Returns200()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync("/api/admin/dashboard?from=2025-11-23T12:00:00Z&to=2026-11-24T12:00:00Z");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Range367Days_Returns400OnTo()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync("/api/admin/dashboard?from=2025-11-22T12:00:00Z&to=2026-11-24T12:00:00Z");

        await ShouldBeFieldErrorAsync(response, "to");
    }

    [Theory]
    [InlineData("2026-11-24T12:00:00Z", "2026-11-24T12:00:00Z")]
    [InlineData("2026-11-25T00:00:00Z", "2026-11-24T00:00:00Z")]
    public async Task FromNotBeforeTo_Returns400OnFrom(string from, string to)
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync($"/api/admin/dashboard?from={from}&to={to}");

        await ShouldBeFieldErrorAsync(response, "from");
    }

    internal static IEnumerable<string> Describe(IEnumerable<DashboardLowStockBody> variants) =>
        variants.Select(variant => $"{variant.ProductName}/{variant.ColorName}/{variant.SizeName}/{variant.Sku}/{variant.Stock}");

    /// <summary>Moves this class's clock to 1 minute after the seed time (once); returns now.</summary>
    private DateTime MoveClockPastSeedTime()
    {
        if (factory.Time.GetUtcNow() == MutableTimeProvider.SeedTime)
        {
            factory.Time.Advance(TimeSpan.FromMinutes(1));
        }

        return factory.Time.GetUtcNow().UtcDateTime;
    }

    private static async Task ShouldBeFieldErrorAsync(HttpResponseMessage response, string field)
    {
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain(field);
    }
}

/// <summary>
/// At exactly the seed time the default range <c>[now − 30 days, now)</c> leaves out ORD-0008,
/// which was placed at that instant: <c>to</c> is exclusive (research R12). Own database; the clock
/// never moves.
/// </summary>
public class AdminDashboardSeedTimeTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task DefaultRange_AtTheSeedTime_Has7Orders()
    {
        using var admin = await factory.LoginAdminAsync();

        var dashboard = await admin.GetDashboardAsync();

        dashboard.To.ShouldBe(MutableTimeProvider.SeedTime.UtcDateTime);
        dashboard.TotalOrders.ShouldBe(7);
        dashboard.OrdersByStatus.Pending.ShouldBe(1);
    }
}

/// <summary>The low-stock threshold comes from <c>Shop:LowStockThreshold</c> (spec FR-038). Own database.</summary>
public class AdminDashboardThresholdTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task Threshold1_ListsOnlyTheStock1Variants()
    {
        using var withThreshold1 = factory.WithWebHostBuilder(builder => builder.UseSetting("Shop:LowStockThreshold", "1"));
        using var anonymous = withThreshold1.CreateClient();
        var auth = await anonymous.LoginOkAsync("admin@store.local", StoreApiFactory.AdminPassword);
        using var admin = withThreshold1.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);

        var dashboard = await admin.GetDashboardAsync();

        AdminDashboardTests.Describe(dashboard.LowStockVariants).ShouldBe(AdminDashboardTests.LowStock.Take(2));
    }
}
