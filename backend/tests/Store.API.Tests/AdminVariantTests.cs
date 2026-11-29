using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US1-5/6, AC 4 (variant step) and AC 5: variant create with a generated SKU (spec FR-013,
/// FR-014). Own database: it creates products and variants.
/// </summary>
public class AdminVariantTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task AddBlackM_Returns201WithGeneratedSku_AndAddingItAgainIs409()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Test Hoodie", await factory.CategoryIdAsync("men-t-shirts"));
        var black = await factory.ColorIdAsync("Black");
        var m = await factory.SizeIdAsync("M");

        var response = await admin.AddVariantAsync(product.Id, black, m, 10);

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        response.Headers.Location!.ToString().ShouldBe($"/api/admin/products/{product.Id}");
        var variant = await response.ReadJsonAsync<AdminVariantBody>();
        variant.Sku.ShouldBe($"P{product.Id.ToString("D3", CultureInfo.InvariantCulture)}-BLACK-M");
        variant.ColorId.ShouldBe(black);
        variant.ColorName.ShouldBe("Black");
        variant.SizeId.ShouldBe(m);
        variant.SizeName.ShouldBe("M");
        variant.Stock.ShouldBe(10);
        Convert.FromBase64String(variant.Version).Length.ShouldBe(8);

        var details = await (await admin.GetAsync($"/api/admin/products/{product.Id}")).ReadOkAsync<AdminProductBody>();
        details.Variants.ShouldHaveSingleItem().ShouldBe(variant);

        var again = await admin.AddVariantAsync(product.Id, black, m, 3);
        again.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await again.ReadErrorAsync()).Code.ShouldBe("variantAlreadyExists");
    }

    [Fact]
    public async Task ShoeSize_IsUsedInTheSku()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Test Runner", await factory.CategoryIdAsync("shoes-sneakers"));

        var variant = await (await admin.AddVariantAsync(product.Id, await factory.ColorIdAsync("White"), await factory.SizeIdAsync("42"), 0))
            .ReadOkAsync<AdminVariantBody>();

        variant.Sku.ShouldBe($"P{product.Id.ToString("D3", CultureInfo.InvariantCulture)}-WHITE-42");
        variant.Stock.ShouldBe(0);
    }

    [Fact]
    public async Task MaxStock_IsAccepted()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Stocked Tee", await factory.CategoryIdAsync("men-t-shirts"));

        var response = await admin.AddVariantAsync(product.Id, await factory.ColorIdAsync("Navy"), await factory.SizeIdAsync("L"), 10_000);

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(10_001)]
    public async Task StockOutOfRange_Returns400(int stock)
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync($"Range Tee {stock}", await factory.CategoryIdAsync("men-t-shirts"));

        var response = await admin.AddVariantAsync(product.Id, await factory.ColorIdAsync("Black"), await factory.SizeIdAsync("S"), stock);

        await ShouldBeFieldErrorAsync(response, "stock");
    }

    [Fact]
    public async Task MissingStock_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("No Stock Tee", await factory.CategoryIdAsync("men-t-shirts"));

        var response = await admin.PostAsJsonAsync(
            $"/api/admin/products/{product.Id}/variants",
            new { colorId = await factory.ColorIdAsync("Black"), sizeId = await factory.SizeIdAsync("S") });

        await ShouldBeFieldErrorAsync(response, "stock");
    }

    [Fact]
    public async Task UnknownColorOrSize_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Unknown Tee", await factory.CategoryIdAsync("men-t-shirts"));
        var black = await factory.ColorIdAsync("Black");
        var m = await factory.SizeIdAsync("M");

        await ShouldBeFieldErrorAsync(await admin.AddVariantAsync(product.Id, 9999, m, 1), "colorId");
        await ShouldBeFieldErrorAsync(await admin.AddVariantAsync(product.Id, black, 9999, 1), "sizeId");
        await ShouldBeFieldErrorAsync(await admin.AddVariantAsync(product.Id, 0, m, 1), "colorId");
    }

    [Fact]
    public async Task UnknownProduct_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.AddVariantAsync(99999, await factory.ColorIdAsync("Black"), await factory.SizeIdAsync("M"), 1);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("productNotFound");
    }

    private static async Task ShouldBeFieldErrorAsync(HttpResponseMessage response, string field)
    {
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors.ShouldNotBeNull();
        error.Errors.Keys.ShouldContain(field);
    }
}
