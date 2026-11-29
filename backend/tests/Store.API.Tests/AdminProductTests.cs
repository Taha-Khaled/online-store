using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US1 / AC 3 and the first step of AC 4: product create, details and status (spec FR-006–FR-011).
/// Own database: it creates and deactivates products.
/// </summary>
public class AdminProductTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task Create_TestHoodie_Returns201Inactive_AndSameNameAgainIs409()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.CreateProductAsync(AdminRecords.ProductBody("Test Hoodie", tShirts));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var product = await response.ReadJsonAsync<AdminProductBody>();
        response.Headers.Location!.ToString().ShouldBe($"/api/admin/products/{product.Id}");
        product.Slug.ShouldBe("test-hoodie");
        product.IsActive.ShouldBeFalse();
        product.Category.ShouldBe(new AdminCategoryBody(tShirts, "T-Shirts", "Men"));
        product.Price.ShouldBe(500m);
        product.CreatedAt.ShouldBe(MutableTimeProvider.SeedTime.UtcDateTime);
        product.Variants.ShouldBeEmpty();
        product.Images.ShouldBeEmpty();

        var again = await admin.CreateProductAsync(AdminRecords.ProductBody("Test Hoodie", tShirts));
        again.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await again.ReadErrorAsync()).Code.ShouldBe("slugAlreadyExists");
    }

    [Fact]
    public async Task Create_WithGivenSlug_UsesIt_AndASeededSlugIs409()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var product = await (await admin.CreateProductAsync(AdminRecords.ProductBody("Custom Tee", tShirts, "my-custom-tee")))
            .ReadOkAsync<AdminProductBody>();
        product.Slug.ShouldBe("my-custom-tee");

        var taken = await admin.CreateProductAsync(AdminRecords.ProductBody("Another Tee", tShirts, "classic-cotton-t-shirt"));
        taken.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await taken.ReadErrorAsync()).Code.ShouldBe("slugAlreadyExists");
    }

    [Theory]
    [InlineData("Some Product", "filters", "slug")]
    [InlineData("Filters", null, "name")]
    public async Task Create_ReservedSlug_Returns400(string name, string? slug, string field)
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.CreateProductAsync(AdminRecords.ProductBody(name, tShirts, slug));

        await ShouldBeFieldErrorAsync(response, field);
    }

    [Fact]
    public async Task Create_InTopLevelOrUnknownCategory_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();
        var men = await factory.CategoryIdAsync("men");

        await ShouldBeFieldErrorAsync(await admin.CreateProductAsync(AdminRecords.ProductBody("Top Level Tee", men)), "categoryId");
        await ShouldBeFieldErrorAsync(await admin.CreateProductAsync(AdminRecords.ProductBody("Nowhere Tee", 99999)), "categoryId");
    }

    [Theory]
    [InlineData("A", null, "500", "name")]
    [InlineData("!!!", null, "500", "name")]
    [InlineData("Bad Slug Tee", "Bad Slug", "500", "slug")]
    [InlineData("Bad Slug Tee", "a--b", "500", "slug")]
    [InlineData("Free Tee", null, "0", "price")]
    [InlineData("Gold Tee", null, "1000000.01", "price")]
    [InlineData("Odd Tee", null, "1.234", "price")]
    public async Task Create_InvalidField_Returns400WithFieldError(string name, string? slug, string price, string field)
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.CreateProductAsync(AdminRecords.ProductBody(name, tShirts, slug, decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture)));

        await ShouldBeFieldErrorAsync(response, field);
    }

    [Fact]
    public async Task Create_DescriptionOver2000_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.PostAsJsonAsync("/api/admin/products", new
        {
            name = "Long Tee",
            description = new string('x', 2001),
            price = 100,
            categoryId = tShirts,
            isFeatured = false
        });

        await ShouldBeFieldErrorAsync(response, "description");
    }

    [Fact]
    public async Task Create_MaxPrice_IsAccepted()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.CreateProductAsync(AdminRecords.ProductBody("Luxury Tee", tShirts, price: 1_000_000m));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Fact]
    public async Task Get_SeededProduct_ShowsExactStockSkusVersionsAndImages()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.ProductIdAsync("classic-cotton-t-shirt");

        var product = await (await admin.GetAsync($"/api/admin/products/{id}")).ReadOkAsync<AdminProductBody>();

        product.Name.ShouldBe("Classic Cotton T-Shirt");
        product.IsActive.ShouldBeTrue();
        product.IsFeatured.ShouldBeTrue();
        product.Variants.Count.ShouldBe(12);
        product.Variants.Select(variant => variant.ColorName).Distinct().ShouldBe(["Black", "Navy", "White"]);
        product.Variants.Take(4).Select(variant => variant.SizeName).ShouldBe(["S", "M", "L", "XL"]);
        var blackM = product.Variants.Single(variant => variant.Sku == "MTS-001-BLK-M");
        blackM.Stock.ShouldBe(1);
        Convert.FromBase64String(blackM.Version).Length.ShouldBe(8);
        product.Variants.Single(variant => variant.Sku == "MTS-001-WHT-L").Stock.ShouldBe(0);
        product.Images.Count.ShouldBe(3);
        product.Images.ShouldAllBe(image => image.IsMain && image.DisplayOrder == 1 && image.ColorId != null);
    }

    [Fact]
    public async Task Get_UnknownProduct_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync("/api/admin/products/99999");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("productNotFound");
    }

    [Fact]
    public async Task Activate_WithoutVariantsOrImages_Returns409ProductNotReady()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Not Ready Tee", await factory.CategoryIdAsync("men-t-shirts"));

        var response = await admin.SetActiveAsync(product.Id, true);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("productNotReady");
        var details = await response.ReadErrorDetailsAsync();
        details.GetProperty("hasVariants").GetBoolean().ShouldBeFalse();
        details.GetProperty("hasImages").GetBoolean().ShouldBeFalse();
        (await (await admin.GetAsync($"/api/admin/products/{product.Id}")).ReadOkAsync<AdminProductBody>()).IsActive.ShouldBeFalse();
    }

    [Fact]
    public async Task Deactivate_IsAlwaysAllowed_AndIdempotent()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Plain Tee", await factory.CategoryIdAsync("men-t-shirts"));

        var first = await (await admin.SetActiveAsync(product.Id, false)).ReadOkAsync<AdminProductBody>();
        var second = await (await admin.SetActiveAsync(product.Id, false)).ReadOkAsync<AdminProductBody>();

        first.IsActive.ShouldBeFalse();
        second.IsActive.ShouldBeFalse();
    }

    [Fact]
    public async Task Status_WithoutActive_Returns400_AndUnknownProductReturns404()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Status Tee", await factory.CategoryIdAsync("men-t-shirts"));

        await ShouldBeFieldErrorAsync(await admin.PatchAsJsonAsync($"/api/admin/products/{product.Id}/status", new { }), "active");

        var unknown = await admin.SetActiveAsync(99999, false);
        unknown.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await unknown.ReadErrorAsync()).Code.ShouldBe("productNotFound");
    }

    [Fact]
    public async Task NewProduct_IsHiddenFromThePublicCatalog()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Hidden Tee", await factory.CategoryIdAsync("men-t-shirts"));
        using var anonymous = factory.CreateClient();

        (await anonymous.GetAsync($"/api/products/{product.Slug}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        var list = await anonymous.GetStringAsync("/api/products?search=Hidden%20Tee");
        list.ShouldContain("\"totalCount\":0");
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
