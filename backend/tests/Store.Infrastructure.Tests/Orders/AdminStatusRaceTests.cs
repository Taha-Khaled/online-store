using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging;
using Shouldly;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Responses;
using Store.Application.Orders.Services;
using Store.Application.Orders.Validators;
using Store.Domain.Entities;
using Store.Domain.Enums;
using Store.Infrastructure.Persistence;
using Store.Infrastructure.Seeding.Data;
using Store.Infrastructure.Tests.Fixtures;

namespace Store.Infrastructure.Tests.Orders;

/// <summary>
/// Research R11: an admin status change based on a stale read never overwrites a change made
/// elsewhere in between; the next attempt re-reads the order and checks the transition table again.
/// Also spec SC-006: the admin status logs carry ids and the order number, never customer data.
/// </summary>
public class AdminStatusRaceTests : IAsyncLifetime
{
    private const string OrderNumber = "ORD-0008";        // Pending, Classic Cotton T-Shirt Black/L × 2
    private const string CottonTeeBlackL = "MTS-001-BLK-L";

    private readonly TestDatabase _db = new();
    private readonly FixedTimeProvider _time = new(Seeders.SeedTime);
    private readonly ListLogger<AdminOrderService> _logger = new();

    private int _orderId;

    public async Task InitializeAsync()
    {
        await using var context = _db.CreateContext();
        await context.Database.MigrateAsync();
        await Seeders.CreateDatabaseSeeder(context, Seeders.DefaultOptions()).SeedAsync();
        _orderId = await context.Orders.Where(order => order.OrderNumber == OrderNumber).Select(order => order.Id).SingleAsync();
    }

    public Task DisposeAsync() => _db.DisposeAsync();

    [Fact]
    public async Task CancelledBeforeTheConfirmSaves_RereadsAndReturnsInvalidStatusTransition()
    {
        var interceptor = new ChangeOrderBeforeSave(
            _db,
            _orderId,
            times: 1,
            orders => orders.ExecuteUpdateAsync(setters => setters.SetProperty(order => order.Status, OrderStatus.Cancelled)));
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => ChangeAsync(context, "Confirmed"));

        error.Code.ShouldBe(ErrorCodes.InvalidStatusTransition);
        interceptor.Fired.ShouldBe(1);
        (await StatusAsync()).ShouldBe(OrderStatus.Cancelled);
    }

    [Fact]
    public async Task ChangedBeforeEverySave_Returns409OrderConflict_AndChangesNothing()
    {
        var stockBefore = await StockAsync();
        var interceptor = new ChangeOrderBeforeSave(_db, _orderId, times: ConcurrencyRetry.MaxAttempts, ChangeNotes);
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => ChangeAsync(context, "Cancelled"));

        error.Code.ShouldBe(ErrorCodes.OrderConflict);
        interceptor.Fired.ShouldBe(ConcurrencyRetry.MaxAttempts);
        (await StatusAsync()).ShouldBe(OrderStatus.Pending);
        (await StockAsync()).ShouldBe(stockBefore);
        _logger.Entries.ShouldContain(entry => entry.Level == LogLevel.Warning && entry.Message.Contains($"{ConcurrencyRetry.MaxAttempts} conflicting attempts"));
    }

    [Fact]
    public async Task OneConflictOnCancel_SecondAttemptCancels_AndReturnsTheStockOnce()
    {
        var stockBefore = await StockAsync();
        var interceptor = new ChangeOrderBeforeSave(_db, _orderId, times: 1, ChangeNotes);
        await using var context = CreateContext(interceptor);

        var order = await ChangeAsync(context, "Cancelled");

        order.Status.ShouldBe(OrderStatus.Cancelled);
        interceptor.Fired.ShouldBe(1);
        (await StatusAsync()).ShouldBe(OrderStatus.Cancelled);
        (await StockAsync()).ShouldBe(stockBefore + 2);
        _logger.Entries.ShouldContain(entry => entry.Message.Contains("from Pending to Cancelled") && entry.Message.EndsWith("attempt 2"));
    }

    [Fact]
    public async Task StatusLogs_HaveTheOrderIdAndNumber_AndNoCustomerData()
    {
        await using var context = _db.CreateContext();
        var personal = await PersonalValuesAsync(context);

        await ChangeAsync(context, "Confirmed");
        await Should.ThrowAsync<ConflictException>(() => ChangeAsync(context, "Delivered"));
        await ChangeAsync(context, "Cancelled");

        _logger.Entries.Count.ShouldBe(3);
        foreach (var (_, message) in _logger.Entries)
        {
            message.ShouldContain(_orderId.ToString(System.Globalization.CultureInfo.InvariantCulture));
            message.ShouldContain(OrderNumber);
            foreach (var value in personal)
            {
                message.ShouldNotContain(value, Case.Insensitive);
            }
        }
    }

    /// <summary>The demo customer's name, email and phone, and the order's shipping fields and notes.</summary>
    private async Task<List<string>> PersonalValuesAsync(AppDbContext context)
    {
        var customer = await context.Users.SingleAsync(user => user.Email == AccountSeedData.DemoCustomerEmail);
        var order = await context.Orders.AsNoTracking().SingleAsync(candidate => candidate.Id == _orderId);
        string?[] values = [customer.FullName, customer.Email, customer.Phone, order.ShippingName, order.ShippingPhone, order.City, order.AddressLine, order.Notes];
        return [.. values.OfType<string>().Where(value => value.Length > 0)];
    }

    private Task<AdminOrderDetailsResponse> ChangeAsync(AppDbContext context, string status) =>
        new AdminOrderService(context, new AdminOrderListQueryValidator(), new ChangeOrderStatusRequestValidator(), _time, _logger)
            .ChangeStatusAsync(_orderId, new ChangeOrderStatusRequest(status));

    private static Task<int> ChangeNotes(IQueryable<Order> orders) =>
        orders.ExecuteUpdateAsync(setters => setters.SetProperty(order => order.Notes, "Changed elsewhere"));

    private async Task<int> StockAsync()
    {
        await using var check = _db.CreateContext();
        return await check.ProductVariants.Where(variant => variant.Sku == CottonTeeBlackL).Select(variant => variant.Stock).SingleAsync();
    }

    private async Task<OrderStatus> StatusAsync()
    {
        await using var check = _db.CreateContext();
        return await check.Orders.Where(order => order.Id == _orderId).Select(order => order.Status).SingleAsync();
    }

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    /// <summary>Before each of the first <c>times</c> saves of a modified order, another connection changes that order.</summary>
    private sealed class ChangeOrderBeforeSave(
        TestDatabase db,
        int orderId,
        int times,
        Func<IQueryable<Order>, Task<int>> change) : SaveChangesInterceptor
    {
        public int Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            var savesOrder = eventData.Context?.ChangeTracker.Entries<Order>().Any(entry => entry.State == EntityState.Modified) == true;
            if (Fired >= times || !savesOrder)
            {
                return result;
            }

            Fired++;
            await using var other = db.CreateContext();
            await change(other.Orders.Where(order => order.Id == orderId));
            return result;
        }
    }
}
