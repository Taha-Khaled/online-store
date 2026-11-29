using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US4-5 and AC 8 (delete part): the admin changes the main image and display order, and deletes
/// images; uploaded files are removed, seed files never are (spec FR-023–FR-025; research R9).
/// Own database and uploads folder.
/// </summary>
public class AdminImageManageTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task DeleteSeededImage_Returns204_AndTheSeedFileStays()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await GetProductAsync(admin, await factory.ProductIdAsync("satin-blouse"));
        var red = product.Images.Single(image => image.ColorName == "Red");

        var response = await admin.DeleteAsync($"/api/admin/images/{red.Id}");

        response.StatusCode.ShouldBe(HttpStatusCode.NoContent);
        var after = await GetProductAsync(admin, product.Id);
        after.Images.ShouldNotContain(image => image.Id == red.Id);
        after.Images.ShouldHaveSingleItem().IsMain.ShouldBeTrue();
        after.IsActive.ShouldBeTrue();
        using var anonymous = factory.CreateClient();
        (await anonymous.GetAsync(red.Url)).StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task DeleteUploadedImage_RemovesItsFile()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, _) = await ProductWithVariantsAsync(admin, "Delete File Tee");
        var image = await UploadAsync(admin, productId, black);
        var path = Path.Combine(factory.UploadsPath, Path.GetFileName(image.Url));
        File.Exists(path).ShouldBeTrue();

        (await admin.DeleteAsync($"/api/admin/images/{image.Id}")).StatusCode.ShouldBe(HttpStatusCode.NoContent);

        File.Exists(path).ShouldBeFalse();
    }

    [Fact]
    public async Task DeleteMain_PromotesTheNextImageOfItsColor_ByDisplayOrderThenId()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, white) = await ProductWithVariantsAsync(admin, "Promote Tee");
        var main = await UploadAsync(admin, productId, black);
        var second = await UploadAsync(admin, productId, black);
        var third = await UploadAsync(admin, productId, black);
        var whiteMain = await UploadAsync(admin, productId, white);
        (await admin.PatchImageAsync(third.Id, new { displayOrder = 2 })).EnsureSuccessStatusCode();

        (await admin.DeleteAsync($"/api/admin/images/{main.Id}")).StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var images = (await GetProductAsync(admin, productId)).Images;
        images.Single(image => image.Id == second.Id).IsMain.ShouldBeTrue();
        images.Single(image => image.Id == third.Id).IsMain.ShouldBeFalse();
        images.Single(image => image.Id == whiteMain.Id).IsMain.ShouldBeTrue();
    }

    [Fact]
    public async Task DeleteTheOnlyImageOfAColor_PromotesNothingInOtherColors()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, white) = await ProductWithVariantsAsync(admin, "Single Color Tee");
        var blackMain = await UploadAsync(admin, productId, black);
        var whiteMain = await UploadAsync(admin, productId, white);
        var whiteSecond = await UploadAsync(admin, productId, white);

        (await admin.DeleteAsync($"/api/admin/images/{blackMain.Id}")).StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var images = (await GetProductAsync(admin, productId)).Images;
        images.Select(image => (image.Id, image.IsMain)).ShouldBe([(whiteMain.Id, true), (whiteSecond.Id, false)], ignoreOrder: true);
    }

    [Fact]
    public async Task DeleteTheLastImage_DeactivatesAnActiveProduct()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, _) = await ProductWithVariantsAsync(admin, "Last Image Tee");
        var image = await UploadAsync(admin, productId, black);
        (await admin.SetActiveAsync(productId, true)).EnsureSuccessStatusCode();

        (await admin.DeleteAsync($"/api/admin/images/{image.Id}")).StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var product = await GetProductAsync(admin, productId);
        product.Images.ShouldBeEmpty();
        product.IsActive.ShouldBeFalse();
    }

    [Fact]
    public async Task IsMainTrue_MovesTheFlagWithinTheGroup()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, white) = await ProductWithVariantsAsync(admin, "Move Main Tee");
        var first = await UploadAsync(admin, productId, black);
        var second = await UploadAsync(admin, productId, black);
        var whiteMain = await UploadAsync(admin, productId, white);

        var updated = await (await admin.PatchImageAsync(second.Id, new { isMain = true })).ReadOkAsync<AdminImageBody>();

        updated.IsMain.ShouldBeTrue();
        var images = (await GetProductAsync(admin, productId)).Images;
        images.Single(image => image.Id == first.Id).IsMain.ShouldBeFalse();
        images.Single(image => image.Id == whiteMain.Id).IsMain.ShouldBeTrue();
    }

    [Fact]
    public async Task IsMainTrueOnTheMain_And_IsMainFalseOnAnotherImage_ChangeNothing()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, _) = await ProductWithVariantsAsync(admin, "Same Main Tee");
        var first = await UploadAsync(admin, productId, black);
        var second = await UploadAsync(admin, productId, black);

        (await (await admin.PatchImageAsync(first.Id, new { isMain = true })).ReadOkAsync<AdminImageBody>()).IsMain.ShouldBeTrue();
        (await (await admin.PatchImageAsync(second.Id, new { isMain = false })).ReadOkAsync<AdminImageBody>()).IsMain.ShouldBeFalse();

        (await GetProductAsync(admin, productId)).Images.Single(image => image.IsMain).Id.ShouldBe(first.Id);
    }

    [Fact]
    public async Task IsMainFalseOnTheMain_Returns400_AndKeepsIt()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, _) = await ProductWithVariantsAsync(admin, "Keep Main Tee");
        var main = await UploadAsync(admin, productId, black);

        var response = await admin.PatchImageAsync(main.Id, new { isMain = false });

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors!.Keys.ShouldContain("isMain");
        (await GetProductAsync(admin, productId)).Images.ShouldHaveSingleItem().IsMain.ShouldBeTrue();
    }

    [Fact]
    public async Task DisplayOrder_IsChanged()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, _) = await ProductWithVariantsAsync(admin, "Order Tee");
        var image = await UploadAsync(admin, productId, black);

        var updated = await (await admin.PatchImageAsync(image.Id, new { displayOrder = 1000 })).ReadOkAsync<AdminImageBody>();

        updated.DisplayOrder.ShouldBe(1000);
        updated.IsMain.ShouldBeTrue();
    }

    [Theory]
    [InlineData("{}", "body")]
    [InlineData("{ \"isMain\": null, \"displayOrder\": null }", "body")]
    [InlineData("{ \"displayOrder\": 1001 }", "displayOrder")]
    [InlineData("{ \"displayOrder\": 0 }", "displayOrder")]
    public async Task InvalidBody_Returns400OnTheField(string body, string field)
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black, _) = await ProductWithVariantsAsync(admin, $"Invalid Tee {Guid.NewGuid():N}");
        var image = await UploadAsync(admin, productId, black);
        using var content = new StringContent(body, System.Text.Encoding.UTF8, "application/json");

        var response = await admin.PatchAsync($"/api/admin/images/{image.Id}", content);

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain(field);
    }

    [Fact]
    public async Task UnknownImage_Returns404_ForUpdateAndDelete()
    {
        using var admin = await factory.LoginAdminAsync();

        var update = await admin.PatchImageAsync(99999, new { isMain = true });
        var delete = await admin.DeleteAsync("/api/admin/images/99999");

        update.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await update.ReadErrorAsync()).Code.ShouldBe("imageNotFound");
        delete.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await delete.ReadErrorAsync()).Code.ShouldBe("imageNotFound");
    }

    /// <summary>A new product with Black/M and White/M variants.</summary>
    private async Task<(int ProductId, int Black, int White)> ProductWithVariantsAsync(HttpClient admin, string name)
    {
        var product = await admin.CreateProductOkAsync(name, await factory.CategoryIdAsync("men-t-shirts"));
        var black = await factory.ColorIdAsync("Black");
        var white = await factory.ColorIdAsync("White");
        var m = await factory.SizeIdAsync("M");
        (await admin.AddVariantAsync(product.Id, black, m, 5)).EnsureSuccessStatusCode();
        (await admin.AddVariantAsync(product.Id, white, m, 5)).EnsureSuccessStatusCode();
        return (product.Id, black, white);
    }

    private static async Task<AdminImageBody> UploadAsync(HttpClient admin, int productId, int colorId) =>
        await (await admin.UploadImageAsync(productId, TestImages.Png(512), "image.png", colorId)).ReadOkAsync<AdminImageBody>();

    private static async Task<AdminProductBody> GetProductAsync(HttpClient admin, int productId) =>
        await (await admin.GetAsync($"/api/admin/products/{productId}")).ReadOkAsync<AdminProductBody>();
}
