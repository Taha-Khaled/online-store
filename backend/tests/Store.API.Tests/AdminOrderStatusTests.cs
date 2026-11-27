using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US2-3/4/5 and AC 10 (status part): the admin moves orders through the transition table; cancel
/// returns stock (spec FR-032–FR-035; research R11). Own database. Each test changes a different
/// seeded order (or its own new order), so the tests do not depend on each other's order.
/// </summary>
public class AdminOrderStatusTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task Ord0007_MovesPendingToConfirmedToShippedToDelivered_EachWithALaterUpdatedAt()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync("ORD-0007");
        var previous = (await (await admin.GetAsync($"/api/admin/orders/{id}")).ReadOkAsync<AdminOrderBody>()).UpdatedAt;

        foreach (var (target, next) in new[] { ("Confirmed", new[] { "Shipped", "Cancelled" }), ("Shipped", ["Delivered"]), ("Delivered", []) })
        {
            factory.Time.Advance(TimeSpan.FromMinutes(1));

            var order = await (await admin.ChangeStatusAsync(id, target)).ReadOkAsync<AdminOrderBody>();

            order.Status.ShouldBe(target);
            order.AllowedNextStatuses.ShouldBe(next);
            order.UpdatedAt.ShouldBe(factory.Time.GetUtcNow().UtcDateTime);
            order.UpdatedAt.ShouldBeGreaterThan(previous);
            previous = order.UpdatedAt;
        }
    }

    [Fact]
    public async Task Ord0008_ToDelivered_Returns409WithAllowedStatuses_AndStaysPending()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync("ORD-0008");

        var response = await admin.ChangeStatusAsync(id, "Delivered");

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("invalidStatusTransition");
        var details = await response.ReadErrorDetailsAsync();
        details.GetProperty("status").GetString().ShouldBe("Pending");
        details.GetProperty("allowedNextStatuses").EnumerateArray().Select(status => status.GetString()).ShouldBe(["Confirmed", "Cancelled"]);
        (await factory.StatusOfAsync(id)).ShouldBe("Pending");
    }

    [Fact]
    public async Task Ord0006Confirmed_ToCancelled_ReturnsEachItemsQuantityToStock()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync("ORD-0006");
        var top = await factory.SeededVariantIdAsync("basic-ribbed-top", "Black", "S");
        var trousers = await factory.SeededVariantIdAsync("wide-leg-trousers", "Black", "S");
        var topBefore = await factory.StockOfAsync(top);
        var trousersBefore = await factory.StockOfAsync(trousers);

        var order = await (await admin.ChangeStatusAsync(id, "cancelled")).ReadOkAsync<AdminOrderBody>();

        order.Status.ShouldBe("Cancelled");
        order.AllowedNextStatuses.ShouldBeEmpty();
        (await factory.StockOfAsync(top)).ShouldBe(topBefore + 3);
        (await factory.StockOfAsync(trousers)).ShouldBe(trousersBefore + 1);
    }

    [Fact]
    public async Task Ord0001Delivered_ToCancelled_Returns409_AndNoStockChanges()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync("ORD-0001");
        var jeans = await factory.SeededVariantIdAsync("classic-denim-jeans", "Blue", "M");
        var jeansBefore = await factory.StockOfAsync(jeans);

        var response = await admin.ChangeStatusAsync(id, "Cancelled");

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("invalidStatusTransition");
        (await response.ReadErrorDetailsAsync()).GetProperty("allowedNextStatuses").GetArrayLength().ShouldBe(0);
        (await factory.StatusOfAsync(id)).ShouldBe("Delivered");
        (await factory.StockOfAsync(jeans)).ShouldBe(jeansBefore);
    }

    [Theory]
    [InlineData("ORD-0005", "Shipped")]
    [InlineData("ORD-0005", "Pending")]
    [InlineData("ORD-0005", "Confirmed")]
    [InlineData("ORD-0003", "Pending")]
    [InlineData("ORD-0003", "Cancelled")]
    public async Task SameStatusOrBackwards_Returns409_AndTheOrderIsUnchanged(string orderNumber, string target)
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync(orderNumber);
        var before = await factory.StatusOfAsync(id);

        var response = await admin.ChangeStatusAsync(id, target);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("invalidStatusTransition");
        (await factory.StatusOfAsync(id)).ShouldBe(before);
    }

    [Theory]
    [InlineData("Unknown")]
    [InlineData("1")]
    [InlineData("")]
    [InlineData(1)]
    [InlineData(null)]
    public async Task InvalidTarget_Returns400OnStatus(object? status)
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.OrderIdAsync("ORD-0002");

        var response = await admin.ChangeStatusAsync(id, status);

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain("status");
        (await factory.StatusOfAsync(id)).ShouldBe("Delivered");
    }

    [Fact]
    public async Task UnknownOrder_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.ChangeStatusAsync(99999, "Confirmed");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("orderNotFound");
    }

    [Fact]
    public async Task CustomerStillCannotCancelAConfirmedOrder()
    {
        using var customer = await factory.LoginDemoCustomerAsync();
        using var admin = await factory.LoginAdminAsync();
        var variant = await factory.SeededVariantIdAsync("classic-denim-jeans", "Blue", "L");
        (await customer.AddToCartAsync(variant, 1)).EnsureSuccessStatusCode();
        var placed = await (await customer.CheckoutAsync()).ReadOrderAsync();
        (await admin.ChangeStatusAsync(placed.Id, "Confirmed")).StatusCode.ShouldBe(HttpStatusCode.OK);
        var stockBefore = await factory.StockOfAsync(variant);

        var response = await customer.PostAsync($"/api/orders/{placed.Id}/cancel", null);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("orderCannotBeCancelled");
        (await factory.StatusOfAsync(placed.Id)).ShouldBe("Confirmed");
        (await factory.StockOfAsync(variant)).ShouldBe(stockBefore);
    }
}
