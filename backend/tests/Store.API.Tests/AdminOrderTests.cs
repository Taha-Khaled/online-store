using System.Net;
using System.Text.Json;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US2-1/2 and AC 10 (list part): the admin sees every customer's orders, filters them and opens one
/// (spec FR-030, FR-031; research R11, R13). Read-only on the seeded orders.
/// </summary>
public class AdminOrderTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private static readonly string[] AllNewestFirst =
        ["ORD-0008", "ORD-0007", "ORD-0006", "ORD-0005", "ORD-0004", "ORD-0003", "ORD-0002", "ORD-0001"];

    [Fact]
    public async Task List_ShowsAllEightSeededOrders_NewestFirst_WithTheCustomer()
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminOrdersAsync();

        page.TotalCount.ShouldBe(8);
        page.Page.ShouldBe(1);
        page.PageSize.ShouldBe(20);
        page.TotalPages.ShouldBe(1);
        page.Items.Select(order => order.OrderNumber).ShouldBe(AllNewestFirst);
        var newest = page.Items[0];
        newest.Status.ShouldBe("Pending");
        newest.CustomerName.ShouldBe("Demo Customer");
        newest.CustomerEmail.ShouldBe("customer@store.local");
        newest.ItemCount.ShouldBe(1);
        newest.Total.ShouldBe(750m);
        newest.CreatedAt.ShouldBe(MutableTimeProvider.SeedTime.UtcDateTime);
    }

    [Theory]
    [InlineData("Pending")]
    [InlineData("pending")]
    [InlineData("PENDING")]
    public async Task StatusFilter_IsCaseInsensitive(string status)
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminOrdersAsync($"?status={status}");

        page.Items.Select(order => order.OrderNumber).ShouldBe(["ORD-0008", "ORD-0007"]);
        page.TotalCount.ShouldBe(2);
    }

    [Theory]
    [InlineData("1")]
    [InlineData("Unknown")]
    public async Task StatusFilter_NumberOrUnknownName_Returns400(string status)
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync($"/api/admin/orders?status={status}");

        await ShouldBeFieldErrorAsync(response, "status");
    }

    [Theory]
    [InlineData("ord-0003", new[] { "ORD-0003" })]
    [InlineData("ORD-000", new[] { "ORD-0008", "ORD-0007", "ORD-0006", "ORD-0005", "ORD-0004", "ORD-0003", "ORD-0002", "ORD-0001" })]
    [InlineData("  CUSTOMER@store ", new[] { "ORD-0008", "ORD-0007", "ORD-0006", "ORD-0005", "ORD-0004", "ORD-0003", "ORD-0002", "ORD-0001" })]
    [InlineData("nobody@example.com", new string[0])]
    public async Task Search_MatchesOrderNumberOrCustomerEmail(string search, string[] expected)
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminOrdersAsync($"?search={Uri.EscapeDataString(search)}");

        page.Items.Select(order => order.OrderNumber).ShouldBe(expected);
    }

    [Fact]
    public async Task SearchAndStatus_AreCombined()
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminOrdersAsync("?status=Delivered&search=ord-0001");

        page.Items.ShouldHaveSingleItem().OrderNumber.ShouldBe("ORD-0001");
    }

    [Fact]
    public async Task SearchLongerThan100Characters_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync($"/api/admin/orders?search={new string('a', 101)}");

        await ShouldBeFieldErrorAsync(response, "search");
    }

    [Theory]
    [InlineData("2026-11-22T12:00:00Z", "2026-11-24T12:00:00Z", new[] { "ORD-0007" })]
    [InlineData("2026-11-22T12:00:01Z", "2026-11-24T12:00:01Z", new[] { "ORD-0008" })]
    [InlineData("2026-11-22T14:00:00%2B02:00", "2026-11-24T14:00:00%2B02:00", new[] { "ORD-0007" })]
    [InlineData("2026-11-22T12:00:00", "2026-11-24T12:00:00", new[] { "ORD-0007" })]
    public async Task DateRange_FromIsInclusive_ToIsExclusive_InUtc(string from, string to, string[] expected)
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminOrdersAsync($"?from={from}&to={to}");

        page.Items.Select(order => order.OrderNumber).ShouldBe(expected);
    }

    [Fact]
    public async Task OnlyFromOrOnlyTo_FiltersOneSide()
    {
        using var admin = await factory.LoginAdminAsync();

        var since = await admin.GetAdminOrdersAsync("?from=2026-11-19T12:00:00Z");
        var before = await admin.GetAdminOrdersAsync("?to=2026-10-28T12:00:00Z");

        since.Items.Select(order => order.OrderNumber).ShouldBe(["ORD-0008", "ORD-0007", "ORD-0006"]);
        before.Items.Select(order => order.OrderNumber).ShouldBe(["ORD-0001"]);
    }

    [Theory]
    [InlineData("2026-11-24T12:00:00Z", "2026-11-24T12:00:00Z")]
    [InlineData("2026-11-25T00:00:00Z", "2026-11-24T00:00:00Z")]
    public async Task FromNotBeforeTo_Returns400(string from, string to)
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync($"/api/admin/orders?from={from}&to={to}");

        await ShouldBeFieldErrorAsync(response, "from");
    }

    [Theory]
    [InlineData("pageSize=101", "pageSize")]
    [InlineData("pageSize=0", "pageSize")]
    [InlineData("page=0", "page")]
    public async Task InvalidPaging_Returns400(string query, string field)
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync($"/api/admin/orders?{query}");

        await ShouldBeFieldErrorAsync(response, field);
    }

    [Fact]
    public async Task Paging_SplitsTheList_AndAPageBeyondTheLastIsEmptyWithTotals()
    {
        using var admin = await factory.LoginAdminAsync();

        var second = await admin.GetAdminOrdersAsync("?page=2&pageSize=3");
        var beyond = await admin.GetAdminOrdersAsync("?page=4&pageSize=3");

        second.Items.Select(order => order.OrderNumber).ShouldBe(["ORD-0005", "ORD-0004", "ORD-0003"]);
        second.TotalPages.ShouldBe(3);
        beyond.Items.ShouldBeEmpty();
        beyond.Page.ShouldBe(4);
        beyond.TotalCount.ShouldBe(8);
        beyond.TotalPages.ShouldBe(3);
    }

    [Fact]
    public async Task Details_OfOrd0008_ShowTheCustomerItemsTotalsAndNextStatuses()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync("ORD-0008");

        var order = await (await admin.GetAsync($"/api/admin/orders/{id}")).ReadOkAsync<AdminOrderBody>();

        order.Id.ShouldBe(id);
        order.OrderNumber.ShouldBe("ORD-0008");
        order.Status.ShouldBe("Pending");
        order.Customer.FullName.ShouldBe("Demo Customer");
        order.Customer.Email.ShouldBe("customer@store.local");
        order.Customer.Phone.ShouldBe("01000000002");
        order.City.ShouldBe("Cairo");
        order.Items.ShouldHaveSingleItem().ShouldBe(new AdminOrderLineBody(
            await factory.SeededVariantIdAsync("classic-cotton-t-shirt", "Black", "L"), "Classic Cotton T-Shirt", "Black", "L", 350m, 2, 700m));
        order.Subtotal.ShouldBe(700m);
        order.ShippingFee.ShouldBe(50m);
        order.Total.ShouldBe(750m);
        order.AllowedNextStatuses.ShouldBe(["Confirmed", "Cancelled"]);
    }

    [Fact]
    public async Task Details_OrderLine_UsesTheSameFieldNameAsTheCustomerApi()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync("ORD-0008");

        using var json = JsonDocument.Parse(await admin.GetStringAsync($"/api/admin/orders/{id}"));

        var line = json.RootElement.GetProperty("items")[0];
        line.TryGetProperty("productVariantId", out _).ShouldBeTrue();
        line.TryGetProperty("variantId", out _).ShouldBeFalse();
    }

    [Theory]
    [InlineData("ORD-0006", new[] { "Shipped", "Cancelled" })]
    [InlineData("ORD-0005", new[] { "Delivered" })]
    [InlineData("ORD-0001", new string[0])]
    [InlineData("ORD-0003", new string[0])]
    public async Task Details_AllowedNextStatuses_FollowTheTransitionTable(string orderNumber, string[] expected)
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync(orderNumber);

        var order = await (await admin.GetAsync($"/api/admin/orders/{id}")).ReadOkAsync<AdminOrderBody>();

        order.AllowedNextStatuses.ShouldBe(expected);
    }

    [Fact]
    public async Task Details_UnknownOrder_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync("/api/admin/orders/99999");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("orderNotFound");
    }

    private static async Task ShouldBeFieldErrorAsync(HttpResponseMessage response, string field)
    {
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain(field);
    }
}
