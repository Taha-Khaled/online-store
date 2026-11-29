using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US4-1 and AC 2: the admin lists every product, active or not, with search, filters, sort and
/// stock figures (spec FR-004, FR-005; research R4). Read-only on the seeded catalog; tests that
/// change data are in <see cref="AdminProductListChangeTests"/>.
/// </summary>
public class AdminProductListTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private static readonly string[] LowStockSlugs =
        ["classic-cotton-t-shirt", "floral-midi-dress", "everyday-white-sneakers", "leather-derby-shoes"];

    [Fact]
    public async Task Default_ListsAll18Products_NewestFirst_With20PerPage()
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminProductsAsync("?pageSize=100");
        var defaults = await admin.GetAdminProductsAsync();

        page.TotalCount.ShouldBe(18);
        defaults.PageSize.ShouldBe(20);
        defaults.TotalPages.ShouldBe(1);
        defaults.Items.Count.ShouldBe(18);
        // Every seeded product has the same CreatedAt, so newest falls back to id descending.
        defaults.Items.Select(item => item.Id).ShouldBe(defaults.Items.Select(item => item.Id).OrderByDescending(id => id));
    }

    [Fact]
    public async Task ClassicCottonTShirt_ItemFields()
    {
        using var admin = await factory.LoginAdminAsync();
        int totalStock;
        await using (var context = factory.CreateDbContext())
        {
            totalStock = await context.ProductVariants.Where(variant => variant.Product.Slug == "classic-cotton-t-shirt").SumAsync(variant => variant.Stock);
        }

        var item = (await admin.GetAdminProductsAsync("?search=classic-cotton")).Items.ShouldHaveSingleItem();

        item.Name.ShouldBe("Classic Cotton T-Shirt");
        item.Slug.ShouldBe("classic-cotton-t-shirt");
        item.Category.ShouldBe(new AdminListCategoryBody(await factory.CategoryIdAsync("men-t-shirts"), "T-Shirts"));
        item.Price.ShouldBe(350m);
        item.IsActive.ShouldBeTrue();
        item.IsFeatured.ShouldBeTrue();
        item.VariantCount.ShouldBe(12);
        item.TotalStock.ShouldBe(totalStock);
        item.MainImageUrl.ShouldBe("/images/products/classic-cotton-t-shirt-black.jpg");
        item.HasLowStock.ShouldBeTrue();
    }

    [Theory]
    [InlineData("MTS-001", "classic-cotton-t-shirt")]
    [InlineData("mts-001-blk", "classic-cotton-t-shirt")]
    [InlineData("leather-derby", "leather-derby-shoes")]
    [InlineData("DERBY SHOES", "leather-derby-shoes")]
    public async Task Search_MatchesSkuSlugOrName(string search, string expectedSlug)
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminProductsAsync($"?search={Uri.EscapeDataString(search)}");

        page.Items.ShouldHaveSingleItem().Slug.ShouldBe(expectedSlug);
    }

    [Fact]
    public async Task Search_DoesNotMatchTheDescription()
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminProductsAsync("?search=breathable");

        page.Items.ShouldBeEmpty();
    }

    [Fact]
    public async Task Filters_CategoryFeaturedAndActive()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var inCategory = await admin.GetAdminProductsAsync($"?categoryId={tShirts}");
        var featured = await admin.GetAdminProductsAsync("?featured=true");
        var notFeatured = await admin.GetAdminProductsAsync("?featured=false");
        var inactive = await admin.GetAdminProductsAsync("?active=false");

        inCategory.Items.Select(item => item.Slug).ShouldBe(["graphic-oversized-tee", "classic-cotton-t-shirt"]);
        featured.TotalCount.ShouldBe(6);
        featured.Items.ShouldAllBe(item => item.IsFeatured);
        notFeatured.TotalCount.ShouldBe(12);
        inactive.Items.ShouldBeEmpty();
    }

    [Fact]
    public async Task LowStock_ReturnsTheFourSeededProducts_AndFalseReturnsTheRest()
    {
        using var admin = await factory.LoginAdminAsync();

        var low = await admin.GetAdminProductsAsync("?lowStock=true");
        var notLow = await admin.GetAdminProductsAsync("?lowStock=false");

        low.Items.Select(item => item.Slug).ShouldBe(LowStockSlugs, ignoreOrder: true);
        low.Items.ShouldAllBe(item => item.HasLowStock);
        notLow.TotalCount.ShouldBe(14);
        notLow.Items.ShouldAllBe(item => !item.HasLowStock);
    }

    [Theory]
    [InlineData("newest")]
    [InlineData("nameAsc")]
    [InlineData("NAMEDESC")]
    [InlineData("priceAsc")]
    [InlineData("priceDesc")]
    public async Task EachSort_OrdersTheList_WithIdAsTiebreaker(string sort)
    {
        using var admin = await factory.LoginAdminAsync();

        var items = (await admin.GetAdminProductsAsync($"?sort={sort}")).Items;

        var expected = sort.ToLowerInvariant() switch
        {
            "nameasc" => items.OrderBy(item => item.Name, StringComparer.Ordinal).ThenBy(item => item.Id),
            "namedesc" => items.OrderByDescending(item => item.Name, StringComparer.Ordinal).ThenBy(item => item.Id),
            "priceasc" => items.OrderBy(item => item.Price).ThenBy(item => item.Id),
            "pricedesc" => items.OrderByDescending(item => item.Price).ThenBy(item => item.Id),
            _ => items.OrderByDescending(item => item.Id)
        };
        items.Select(item => item.Id).ShouldBe(expected.Select(item => item.Id));
    }

    [Fact]
    public async Task PriceSort_TieIsBrokenById()
    {
        using var admin = await factory.LoginAdminAsync();

        var items = (await admin.GetAdminProductsAsync("?sort=priceDesc")).Items;

        // Casual Shirt Dress (8) and High Waist Jeans (12) are both 1,050.
        var tied = items.Where(item => item.Price == 1050m).Select(item => item.Slug).ToList();
        tied.ShouldBe(["casual-shirt-dress", "high-waist-jeans"]);
    }

    [Theory]
    [InlineData("sort=2", "sort")]
    [InlineData("sort=popular", "sort")]
    [InlineData("pageSize=101", "pageSize")]
    [InlineData("pageSize=0", "pageSize")]
    [InlineData("page=0", "page")]
    public async Task InvalidQuery_Returns400OnTheField(string query, string field)
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync($"/api/admin/products?{query}");

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain(field);
    }

    [Fact]
    public async Task SearchLongerThan100Characters_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.GetAsync($"/api/admin/products?search={new string('a', 101)}");

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors!.Keys.ShouldContain("search");
    }

    [Fact]
    public async Task PageBeyondTheLast_IsEmptyWithTotals()
    {
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminProductsAsync("?page=3&pageSize=10");

        page.Items.ShouldBeEmpty();
        page.TotalCount.ShouldBe(18);
        page.TotalPages.ShouldBe(2);
    }

    /// <summary>The public list's total, for comparing with the admin list.</summary>
    internal static async Task<int> PublicTotalAsync(StoreApiFactory factory)
    {
        using var anonymous = factory.CreateClient();
        using var json = JsonDocument.Parse(await anonymous.GetStringAsync("/api/products?pageSize=48"));
        return json.RootElement.GetProperty("totalCount").GetInt32();
    }
}

/// <summary>Admin product list cases that change the catalog; own database.</summary>
public class AdminProductListChangeTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task DeactivatedProduct_StaysInTheAdminList_AndLeavesThePublicList()
    {
        using var admin = await factory.LoginAdminAsync();
        var adminBefore = (await admin.GetAdminProductsAsync()).TotalCount;
        var publicBefore = await AdminProductListTests.PublicTotalAsync(factory);
        var id = await factory.ProductIdAsync("satin-blouse");

        (await admin.SetActiveAsync(id, false)).EnsureSuccessStatusCode();

        (await admin.GetAdminProductsAsync()).TotalCount.ShouldBe(adminBefore);
        (await AdminProductListTests.PublicTotalAsync(factory)).ShouldBe(publicBefore - 1);
        var inactive = await admin.GetAdminProductsAsync("?active=false");
        inactive.Items.ShouldContain(item => item.Slug == "satin-blouse" && !item.IsActive);
        inactive.Items.ShouldAllBe(item => !item.IsActive);
    }

    [Fact]
    public async Task ProductWhoseOnlyVariantHasStock0_IsNotLowStock()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Empty Stock Tee", await factory.CategoryIdAsync("men-t-shirts"));
        (await admin.AddVariantAsync(product.Id, await factory.ColorIdAsync("Black"), await factory.SizeIdAsync("M"), 0)).EnsureSuccessStatusCode();

        var low = await admin.GetAdminProductsAsync("?lowStock=true&search=empty-stock-tee");
        var item = (await admin.GetAdminProductsAsync("?search=empty-stock-tee")).Items.ShouldHaveSingleItem();

        low.Items.ShouldBeEmpty();
        item.HasLowStock.ShouldBeFalse();
        item.TotalStock.ShouldBe(0);
        item.VariantCount.ShouldBe(1);
        item.MainImageUrl.ShouldBeNull();
        item.IsActive.ShouldBeFalse();
    }
}
