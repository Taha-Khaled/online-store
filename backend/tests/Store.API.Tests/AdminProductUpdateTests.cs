using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US4-2/6: the admin edits product details and price; carts follow the new price while orders
/// keep their stored prices (spec FR-010; research R5). Own database.
/// </summary>
public class AdminProductUpdateTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task RenameWithoutSlug_KeepsTheSlug_AndChangesTheOtherFields()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Rename Tee", await factory.CategoryIdAsync("men-t-shirts"));
        var shirts = await factory.CategoryIdAsync("men-shirts");

        var updated = await (await admin.PutProductAsync(product.Id, new
        {
            name = "  Renamed Tee  ",
            slug = (string?)null,
            description = "New text",
            price = 620.5m,
            categoryId = shirts,
            isFeatured = true
        })).ReadOkAsync<AdminProductBody>();

        updated.Name.ShouldBe("Renamed Tee");
        updated.Slug.ShouldBe("rename-tee");
        updated.Description.ShouldBe("New text");
        updated.Price.ShouldBe(620.5m);
        updated.Category.Id.ShouldBe(shirts);
        updated.IsFeatured.ShouldBeTrue();
        updated.IsActive.ShouldBeFalse();
        updated.CreatedAt.ShouldBe(product.CreatedAt);
    }

    [Fact]
    public async Task NewSlug_IsSaved_AndItsOwnSlugIsAllowed()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Slug Tee", await factory.CategoryIdAsync("men-t-shirts"));
        var category = product.Category.Id;

        var own = await admin.PutProductAsync(product.Id, AdminRecords.ProductBody("Slug Tee", category, "slug-tee"));
        var renamed = await (await admin.PutProductAsync(product.Id, AdminRecords.ProductBody("Slug Tee", category, "better-slug-tee")))
            .ReadOkAsync<AdminProductBody>();

        own.StatusCode.ShouldBe(HttpStatusCode.OK);
        renamed.Slug.ShouldBe("better-slug-tee");
    }

    [Fact]
    public async Task SlugOfAnotherProduct_Returns409_AndNothingChanges()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Clash Tee", await factory.CategoryIdAsync("men-t-shirts"));

        var response = await admin.PutProductAsync(product.Id, AdminRecords.ProductBody("Clash Tee Two", product.Category.Id, "classic-cotton-t-shirt"));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("slugAlreadyExists");
        var after = await (await admin.GetAsync($"/api/admin/products/{product.Id}")).ReadOkAsync<AdminProductBody>();
        after.Name.ShouldBe("Clash Tee");
        after.Slug.ShouldBe("clash-tee");
    }

    [Theory]
    [InlineData("men")]
    [InlineData(null)]
    public async Task TopLevelOrUnknownCategory_Returns400(string? categorySlug)
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync($"Category Tee {categorySlug ?? "none"}", await factory.CategoryIdAsync("men-t-shirts"));
        var categoryId = categorySlug is null ? 99999 : await factory.CategoryIdAsync(categorySlug);

        var response = await admin.PutProductAsync(product.Id, AdminRecords.ProductBody(product.Name, categoryId));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors!.Keys.ShouldContain("categoryId");
    }

    [Theory]
    [InlineData("x", 500, "name")]
    [InlineData("Valid Name", 0, "price")]
    public async Task InvalidBody_Returns400OnTheField(string name, decimal price, string field)
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.ProductIdAsync("linen-summer-shirt");

        var response = await admin.PutProductAsync(id, AdminRecords.ProductBody(name, await factory.CategoryIdAsync("men-shirts"), price: price));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors!.Keys.ShouldContain(field);
    }

    [Fact]
    public async Task UnknownProduct_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.PutProductAsync(99999, AdminRecords.ProductBody("Ghost Tee", await factory.CategoryIdAsync("men-t-shirts")));

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("productNotFound");
    }

    [Fact]
    public async Task UpdatingAnActiveProduct_KeepsItActive()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.ProductIdAsync("running-shoes");

        var updated = await (await admin.PutProductAsync(id, AdminRecords.ProductBody("Running Shoes", await factory.CategoryIdAsync("shoes-sneakers"), price: 1950m)))
            .ReadOkAsync<AdminProductBody>();

        updated.IsActive.ShouldBeTrue();
        updated.Slug.ShouldBe("running-shoes");
    }

    [Fact]
    public async Task PriceChange_CartShowsTheNewPrice_OrderKeepsItsItemPrice()
    {
        using var admin = await factory.LoginAdminAsync();
        var jeansId = await factory.ProductIdAsync("classic-denim-jeans");
        var variantId = await factory.SeededVariantIdAsync("classic-denim-jeans", "Blue", "L");
        var (customer, _) = await factory.NewCustomerAsync();
        using (customer)
        {
            (await customer.AddToCartAsync(variantId, 1)).EnsureSuccessStatusCode();

            (await admin.PutProductAsync(jeansId, AdminRecords.ProductBody("Classic Denim Jeans", await factory.CategoryIdAsync("men-pants"), "classic-denim-jeans", 1200m)))
                .EnsureSuccessStatusCode();

            (await customer.GetCartAsync()).Items.Single(line => line.VariantId == variantId).UnitPrice.ShouldBe(1200m);
        }

        var orderId = await factory.OrderIdAsync("ORD-0001");
        var order = await (await admin.GetAsync($"/api/admin/orders/{orderId}")).ReadOkAsync<AdminOrderBody>();
        order.Items.Single(line => line.ProductName == "Classic Denim Jeans").UnitPrice.ShouldBe(1100m);
        order.Subtotal.ShouldBe(1800m);
    }
}
