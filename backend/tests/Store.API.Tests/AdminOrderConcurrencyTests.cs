using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// AC 11 (research R11): the demo customer cancels ORD-0008 while the admin confirms it. Both
/// requests start together behind a barrier; exactly one wins, and the stock comes back at most
/// once. xUnit creates a class instance per test case, so every run gets its own factory and
/// freshly seeded database.
/// </summary>
public class AdminOrderConcurrencyTests : IAsyncLifetime
{
    private readonly StoreApiFactory _factory = new();

    /// <summary>Starts the app, which migrates and seeds the database, before the test reads it.</summary>
    public Task InitializeAsync()
    {
        _factory.CreateClient().Dispose();
        return Task.CompletedTask;
    }

    public Task DisposeAsync() => ((IAsyncLifetime)_factory).DisposeAsync();

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    [InlineData(5)]
    public async Task CustomerCancel_AndAdminConfirm_ExactlyOneWins(int run)
    {
        using var customer = await _factory.LoginDemoCustomerAsync();
        using var admin = await _factory.LoginAdminAsync();
        var orderId = await _factory.OrderIdAsync("ORD-0008");
        var blackL = await _factory.SeededVariantIdAsync("classic-cotton-t-shirt", "Black", "L");
        var stockBefore = await _factory.StockOfAsync(blackL);
        using var barrier = new Barrier(2);

        var cancel = Task.Run(() =>
        {
            barrier.SignalAndWait();
            return customer.PostAsync($"/api/orders/{orderId}/cancel", null);
        });
        var confirm = Task.Run(() =>
        {
            barrier.SignalAndWait();
            return admin.ChangeStatusAsync(orderId, "Confirmed");
        });
        var responses = await Task.WhenAll(cancel, confirm);
        var cancelWon = responses[0].StatusCode == HttpStatusCode.OK;

        responses.Count(response => response.StatusCode == HttpStatusCode.OK).ShouldBe(1, $"run {run}");
        var loser = responses.Single(response => response.StatusCode != HttpStatusCode.OK);
        loser.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var status = await _factory.StatusOfAsync(orderId);
        var stock = await _factory.StockOfAsync(blackL);
        if (cancelWon)
        {
            (await loser.ReadErrorAsync()).Code.ShouldBe("invalidStatusTransition");
            status.ShouldBe("Cancelled");
            stock.ShouldBe(stockBefore + 2);
        }
        else
        {
            (await loser.ReadErrorAsync()).Code.ShouldBe("orderCannotBeCancelled");
            status.ShouldBe("Confirmed");
            stock.ShouldBe(stockBefore);
        }
    }
}
