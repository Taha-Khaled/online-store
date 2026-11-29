using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US3-1/2 and AC 6: the admin sets stock only with the version token they loaded, so units sold
/// in between are never overwritten (spec FR-015; research R6). Own database. Each test uses its
/// own seeded variant.
/// </summary>
public class AdminVariantStockTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task Ac6_SaleAfterLoading_StaleSaveIs409WithCurrentStock_ThenSavesWithTheNewVersion()
    {
        using var admin = await factory.LoginAdminAsync();
        var (variantId, loaded) = await LoadVariantAsync(admin, "classic-cotton-t-shirt", "Black", "M");
        var atTen = await (await admin.PutStockAsync(variantId, 10, loaded.Version)).ReadOkAsync<AdminVariantBody>();
        atTen.Stock.ShouldBe(10);
        atTen.Version.ShouldNotBe(loaded.Version);

        await BuyAsync(variantId, 2);

        var stale = await admin.PutStockAsync(variantId, 15, atTen.Version);
        stale.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await stale.ReadErrorAsync()).Code.ShouldBe("stockChanged");
        var details = await stale.ReadErrorDetailsAsync();
        details.GetProperty("variantId").GetInt32().ShouldBe(variantId);
        details.GetProperty("stock").GetInt32().ShouldBe(8);
        var currentVersion = details.GetProperty("version").GetString()!;
        currentVersion.ShouldNotBe(atTen.Version);
        (await factory.StockOfAsync(variantId)).ShouldBe(8);

        var saved = await (await admin.PutStockAsync(variantId, 15, currentVersion)).ReadOkAsync<AdminVariantBody>();
        saved.Id.ShouldBe(variantId);
        saved.Stock.ShouldBe(15);
        saved.Version.ShouldNotBe(currentVersion);
        (await factory.StockOfAsync(variantId)).ShouldBe(15);
    }

    [Fact]
    public async Task StaleVersion_WithTheCurrentStockAsValue_IsStill409()
    {
        using var admin = await factory.LoginAdminAsync();
        var (variantId, loaded) = await LoadVariantAsync(admin, "classic-cotton-t-shirt", "White", "M");
        var atFive = await (await admin.PutStockAsync(variantId, 5, loaded.Version)).ReadOkAsync<AdminVariantBody>();
        await BuyAsync(variantId, 1);

        var response = await admin.PutStockAsync(variantId, 4, atFive.Version);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("stockChanged");
        (await response.ReadErrorDetailsAsync()).GetProperty("stock").GetInt32().ShouldBe(4);
        (await factory.StockOfAsync(variantId)).ShouldBe(4);
    }

    [Fact]
    public async Task SameStockWithTheCurrentVersion_Returns200Unchanged()
    {
        using var admin = await factory.LoginAdminAsync();
        var (variantId, loaded) = await LoadVariantAsync(admin, "classic-denim-jeans", "Blue", "S");

        var saved = await (await admin.PutStockAsync(variantId, loaded.Stock, loaded.Version)).ReadOkAsync<AdminVariantBody>();

        saved.ShouldBe(loaded);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(10_000)]
    public async Task StockAtTheLimits_IsSaved(int stock)
    {
        using var admin = await factory.LoginAdminAsync();
        var (variantId, loaded) = await LoadVariantAsync(admin, "slim-fit-chinos", "Beige", stock == 0 ? "M" : "S");

        var saved = await (await admin.PutStockAsync(variantId, stock, loaded.Version)).ReadOkAsync<AdminVariantBody>();

        saved.Stock.ShouldBe(stock);
    }

    [Theory]
    [InlineData("{ \"stock\": 10001, \"version\": \"AAAAAAAAB9E=\" }", "stock")]
    [InlineData("{ \"stock\": -1, \"version\": \"AAAAAAAAB9E=\" }", "stock")]
    [InlineData("{ \"version\": \"AAAAAAAAB9E=\" }", "stock")]
    [InlineData("{ \"stock\": 5 }", "version")]
    [InlineData("{ \"stock\": 5, \"version\": null }", "version")]
    [InlineData("{ \"stock\": 5, \"version\": \"AAAA\" }", "version")]
    [InlineData("{ \"stock\": 5, \"version\": \"not base64!\" }", "version")]
    public async Task InvalidBody_Returns400OnTheField(string body, string field)
    {
        using var admin = await factory.LoginAdminAsync();
        var (variantId, _) = await LoadVariantAsync(admin, "classic-denim-jeans", "Blue", "XL");
        var before = await factory.StockOfAsync(variantId);
        using var content = new StringContent(body, System.Text.Encoding.UTF8, "application/json");

        var response = await admin.PutAsync($"/api/admin/variants/{variantId}", content);

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain(field);
        (await factory.StockOfAsync(variantId)).ShouldBe(before);
    }

    [Fact]
    public async Task UnknownVariant_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.PutStockAsync(99999, 5, "AAAAAAAAB9E=");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("variantNotFound");
    }

    /// <summary>The variant as the admin product details show it (with its version token).</summary>
    private async Task<(int Id, AdminVariantBody Variant)> LoadVariantAsync(HttpClient admin, string productSlug, string color, string size)
    {
        var productId = await factory.ProductIdAsync(productSlug);
        var product = await (await admin.GetAsync($"/api/admin/products/{productId}")).ReadOkAsync<AdminProductBody>();
        var variant = product.Variants.Single(candidate => candidate.ColorName == color && candidate.SizeName == size);
        return (variant.Id, variant);
    }

    /// <summary>A new customer checks out <paramref name="quantity"/> units of the variant.</summary>
    private async Task BuyAsync(int variantId, int quantity)
    {
        var (customer, _) = await factory.NewCustomerAsync();
        using (customer)
        {
            (await customer.AddToCartAsync(variantId, quantity)).EnsureSuccessStatusCode();
            (await customer.CheckoutAsync()).StatusCode.ShouldBe(HttpStatusCode.Created);
        }
    }
}
