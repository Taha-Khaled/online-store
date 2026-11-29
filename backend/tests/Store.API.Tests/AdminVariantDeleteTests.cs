using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US3-3/4 and AC 7: a variant no order uses can be deleted; it leaves every cart, and an active
/// product left without variants is deactivated (spec FR-016; research R8). Own database.
/// </summary>
public class AdminVariantDeleteTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task VariantFromAnOrder_Returns409VariantInUse_AndStays()
    {
        using var admin = await factory.LoginAdminAsync();
        var variantId = await factory.SeededVariantIdAsync("classic-denim-jeans", "Blue", "M");

        var response = await admin.DeleteAsync($"/api/admin/variants/{variantId}");

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("variantInUse");
        await using var context = factory.CreateDbContext();
        context.ProductVariants.Any(variant => variant.Id == variantId).ShouldBeTrue();
    }

    [Fact]
    public async Task OnlyVariantOfAnActiveProduct_InACart_Returns204_LeavesTheCart_AndDeactivatesTheProduct()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, variantId) = await ActiveProductWithOneVariantAsync(admin, "Delete Hoodie");
        var (customer, _) = await factory.NewCustomerAsync();
        using (customer)
        {
            (await customer.AddToCartAsync(variantId, 1)).EnsureSuccessStatusCode();

            var response = await admin.DeleteAsync($"/api/admin/variants/{variantId}");

            response.StatusCode.ShouldBe(HttpStatusCode.NoContent);
            (await customer.GetCartAsync()).Items.ShouldNotContain(line => line.VariantId == variantId);
        }

        var product = await GetProductAsync(admin, productId);
        product.IsActive.ShouldBeFalse();
        product.Variants.ShouldBeEmpty();
    }

    [Fact]
    public async Task OneOfTwoVariants_KeepsTheProductActive()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, variantId) = await ActiveProductWithOneVariantAsync(admin, "Two Variant Hoodie");
        (await admin.AddVariantAsync(productId, await factory.ColorIdAsync("Black"), await factory.SizeIdAsync("L"), 4)).EnsureSuccessStatusCode();

        (await admin.DeleteAsync($"/api/admin/variants/{variantId}")).StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var product = await GetProductAsync(admin, productId);
        product.IsActive.ShouldBeTrue();
        product.Variants.ShouldHaveSingleItem().SizeName.ShouldBe("L");
    }

    [Fact]
    public async Task LastVariantOfAnInactiveProduct_LeavesItInactive()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Inactive Hoodie", await factory.CategoryIdAsync("men-t-shirts"));
        var variant = await (await admin.AddVariantAsync(product.Id, await factory.ColorIdAsync("Black"), await factory.SizeIdAsync("M"), 2))
            .ReadOkAsync<AdminVariantBody>();

        (await admin.DeleteAsync($"/api/admin/variants/{variant.Id}")).StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var after = await GetProductAsync(admin, product.Id);
        after.IsActive.ShouldBeFalse();
        after.Variants.ShouldBeEmpty();
    }

    [Fact]
    public async Task UnknownVariant_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.DeleteAsync("/api/admin/variants/99999");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("variantNotFound");
    }

    /// <summary>As in AC 4: a new product with a Black/M variant and one image, activated.</summary>
    private async Task<(int ProductId, int VariantId)> ActiveProductWithOneVariantAsync(HttpClient admin, string name)
    {
        var product = await admin.CreateProductOkAsync(name, await factory.CategoryIdAsync("men-t-shirts"));
        var black = await factory.ColorIdAsync("Black");
        var variant = await (await admin.AddVariantAsync(product.Id, black, await factory.SizeIdAsync("M"), 10)).ReadOkAsync<AdminVariantBody>();
        (await admin.UploadImageAsync(product.Id, TestImages.Png(1024), "hoodie.png", black)).EnsureSuccessStatusCode();
        (await admin.SetActiveAsync(product.Id, true)).EnsureSuccessStatusCode();
        return (product.Id, variant.Id);
    }

    private static async Task<AdminProductBody> GetProductAsync(HttpClient admin, int productId) =>
        await (await admin.GetAsync($"/api/admin/products/{productId}")).ReadOkAsync<AdminProductBody>();
}
