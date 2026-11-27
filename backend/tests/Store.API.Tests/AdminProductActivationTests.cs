using System.Net;
using System.Text.Json;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// AC 4 end to end (US1, SC-002): a new product becomes sellable in 4 calls — create, add a
/// variant, upload an image, activate — and disappears from the public catalog when deactivated.
/// Own database and uploads folder.
/// </summary>
public class AdminProductActivationTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task TestHoodie_BecomesVisibleAfterVariantAndImage_AndHiddenWhenDeactivated()
    {
        using var admin = await factory.LoginAdminAsync();
        using var anonymous = factory.CreateClient();
        var black = await factory.ColorIdAsync("Black");

        var product = await admin.CreateProductOkAsync("Test Hoodie", await factory.CategoryIdAsync("men-t-shirts"));
        var notReady = await admin.SetActiveAsync(product.Id, true);
        notReady.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await notReady.ReadErrorAsync()).Code.ShouldBe("productNotReady");

        (await admin.AddVariantAsync(product.Id, black, await factory.SizeIdAsync("M"), 10)).StatusCode.ShouldBe(HttpStatusCode.Created);
        var onlyVariant = await admin.SetActiveAsync(product.Id, true);
        onlyVariant.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var details = await onlyVariant.ReadErrorDetailsAsync();
        details.GetProperty("hasVariants").GetBoolean().ShouldBeTrue();
        details.GetProperty("hasImages").GetBoolean().ShouldBeFalse();

        var image = await (await admin.UploadImageAsync(product.Id, TestImages.Png(100 * 1024), "hoodie.png", black)).ReadOkAsync<AdminImageBody>();
        var activated = await (await admin.SetActiveAsync(product.Id, true)).ReadOkAsync<AdminProductBody>();
        activated.IsActive.ShouldBeTrue();

        var list = await anonymous.GetStringAsync("/api/products?search=Test%20Hoodie");
        using (var listJson = JsonDocument.Parse(list))
        {
            var item = listJson.RootElement.GetProperty("items").EnumerateArray().ShouldHaveSingleItem();
            item.GetProperty("slug").GetString().ShouldBe("test-hoodie");
            item.GetProperty("mainImageUrl").GetString().ShouldBe(image.Url);
        }

        var publicDetails = await anonymous.GetAsync("/api/products/test-hoodie");
        publicDetails.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await publicDetails.Content.ReadAsStringAsync()).ShouldContain(image.Url);

        (await admin.SetActiveAsync(product.Id, false)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await anonymous.GetAsync("/api/products/test-hoodie")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task ActivatingAnActiveProduct_IsIdempotent()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.ProductIdAsync("classic-cotton-t-shirt");

        var response = await admin.SetActiveAsync(id, true);

        (await response.ReadOkAsync<AdminProductBody>()).IsActive.ShouldBeTrue();
    }
}
