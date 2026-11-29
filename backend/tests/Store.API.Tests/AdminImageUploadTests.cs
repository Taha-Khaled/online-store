using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Store.API.Tests.Fixtures;
using Store.Domain.Entities;

namespace Store.API.Tests;

/// <summary>
/// US4-3/4 and AC 8 (upload part): image upload checked by content and size, stored under a
/// generated name and served publicly (spec FR-017–FR-022). Own database and uploads folder.
/// </summary>
public class AdminImageUploadTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private const int MaxBytes = 5 * 1024 * 1024;

    [Fact]
    public async Task Png100KB_Returns201_StoredUnderAGeneratedName_AndServed()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Photo Tee");
        var bytes = TestImages.Png(100 * 1024);

        var response = await admin.UploadImageAsync(productId, bytes, "my-photo.png", black);

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        response.Headers.Location!.ToString().ShouldBe($"/api/admin/products/{productId}");
        var image = await response.ReadJsonAsync<AdminImageBody>();
        image.Url.ShouldStartWith("/images/uploads/");
        image.Url.ShouldNotContain("my-photo");
        var fileName = image.Url["/images/uploads/".Length..];
        Path.GetExtension(fileName).ShouldBe(".png");
        Guid.TryParseExact(Path.GetFileNameWithoutExtension(fileName), "N", out _).ShouldBeTrue();
        image.ColorId.ShouldBe(black);
        image.ColorName.ShouldBe("Black");
        image.IsMain.ShouldBeTrue();
        image.DisplayOrder.ShouldBe(1);

        using var anonymous = factory.CreateClient();
        var served = await anonymous.GetAsync(image.Url);
        served.StatusCode.ShouldBe(HttpStatusCode.OK);
        served.Content.Headers.ContentType!.MediaType.ShouldBe("image/png");
        (await served.Content.ReadAsByteArrayAsync()).ShouldBe(bytes);
    }

    [Fact]
    public async Task JpegAndWebp_AreStoredWithTheirDetectedExtension()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Format Tee");

        var jpeg = await (await admin.UploadImageAsync(productId, TestImages.Jpeg(2048), "photo.png", black)).ReadOkAsync<AdminImageBody>();
        var webp = await (await admin.UploadImageAsync(productId, TestImages.Webp(2048), "photo.gif", black)).ReadOkAsync<AdminImageBody>();

        jpeg.Url.ShouldEndWith(".jpg");
        webp.Url.ShouldEndWith(".webp");
    }

    [Fact]
    public async Task TextRenamedToJpg_Returns400InvalidImage_AndStoresNothing()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Text Tee");

        await ShouldBeInvalidImageAsync(productId, () => admin.UploadImageAsync(productId, TestImages.Text(), "notes.jpg", black));
    }

    [Fact]
    public async Task SixMegabyteImage_Returns400InvalidImage_AndStoresNothing()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Huge Tee");

        await ShouldBeInvalidImageAsync(productId, () => admin.UploadImageAsync(productId, TestImages.Png(6 * 1024 * 1024), "huge.png", black));
    }

    [Fact]
    public async Task OneByteOverTheLimit_Returns400InvalidImage()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Over Tee");

        await ShouldBeInvalidImageAsync(productId, () => admin.UploadImageAsync(productId, TestImages.Png(MaxBytes + 1), "over.png", black));
    }

    [Fact]
    public async Task ExactlyFiveMegabytes_IsAccepted()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Limit Tee");

        var response = await admin.UploadImageAsync(productId, TestImages.Jpeg(MaxBytes), "limit.jpg", black);

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Fact]
    public async Task EmptyFile_Returns400InvalidImage()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Empty Tee");

        await ShouldBeInvalidImageAsync(productId, () => admin.UploadImageAsync(productId, [], "empty.png", black));
    }

    [Fact]
    public async Task NoFileField_Returns400InvalidImage()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, _) = await ProductWithBlackVariantAsync(admin, "Missing Tee");
        using var form = new MultipartFormDataContent { { new StringContent("true"), "isMain" } };

        await ShouldBeInvalidImageAsync(productId, () => admin.PostAsync($"/api/admin/products/{productId}/images", form));
    }

    [Fact]
    public async Task JsonBody_Returns415()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, _) = await ProductWithBlackVariantAsync(admin, "Json Tee");

        var response = await admin.PostAsJsonAsync($"/api/admin/products/{productId}/images", new { isMain = true });

        response.StatusCode.ShouldBe(HttpStatusCode.UnsupportedMediaType);
    }

    [Fact]
    public async Task ColorNotUsedByTheProduct_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, _) = await ProductWithBlackVariantAsync(admin, "Red Tee");

        var response = await admin.UploadImageAsync(productId, TestImages.Png(1024), "red.png", await factory.ColorIdAsync("Red"));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain("colorId");
    }

    [Fact]
    public async Task FirstImageIsMain_AMainUploadMovesTheFlag_AndOrderGoesLast()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Main Tee");

        var first = await (await admin.UploadImageAsync(productId, TestImages.Png(512), "a.png", black, isMain: false)).ReadOkAsync<AdminImageBody>();
        var second = await (await admin.UploadImageAsync(productId, TestImages.Png(512), "b.png", black, isMain: true)).ReadOkAsync<AdminImageBody>();
        var third = await (await admin.UploadImageAsync(productId, TestImages.Png(512), "c.png", black)).ReadOkAsync<AdminImageBody>();

        first.IsMain.ShouldBeTrue();
        second.IsMain.ShouldBeTrue();
        third.IsMain.ShouldBeFalse();
        third.DisplayOrder.ShouldBe(3);
        var images = (await (await admin.GetAsync($"/api/admin/products/{productId}")).ReadOkAsync<AdminProductBody>()).Images;
        images.Single(image => image.IsMain).Id.ShouldBe(second.Id);
        images.Select(image => image.DisplayOrder).ShouldBe([1, 2, 3]);
    }

    [Fact]
    public async Task GeneralImage_WithoutColor_IsAllowed_AndIsMainOfItsOwnGroup()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "General Tee");
        await admin.UploadImageAsync(productId, TestImages.Png(512), "black.png", black);

        var general = await (await admin.UploadImageAsync(productId, TestImages.Png(512), "general.png")).ReadOkAsync<AdminImageBody>();

        general.ColorId.ShouldBeNull();
        general.ColorName.ShouldBeNull();
        general.IsMain.ShouldBeTrue();
        general.DisplayOrder.ShouldBe(1);
    }

    [Fact]
    public async Task GroupAtTheHighestDisplayOrder_NewImageIsCappedAt1000()
    {
        using var admin = await factory.LoginAdminAsync();
        var (productId, black) = await ProductWithBlackVariantAsync(admin, "Cap Tee");
        await using (var context = factory.CreateDbContext())
        {
            context.ProductImages.Add(new ProductImage(productId, black, "/images/products/cap-tee-black.jpg", 1000, true));
            await context.SaveChangesAsync();
        }

        var image = await (await admin.UploadImageAsync(productId, TestImages.Png(512), "cap.png", black)).ReadOkAsync<AdminImageBody>();

        image.DisplayOrder.ShouldBe(1000);
    }

    [Fact]
    public async Task UnknownProduct_Returns404()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.UploadImageAsync(99999, TestImages.Png(512), "x.png");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("productNotFound");
    }

    private async Task<(int ProductId, int BlackId)> ProductWithBlackVariantAsync(HttpClient admin, string name)
    {
        var product = await admin.CreateProductOkAsync(name, await factory.CategoryIdAsync("men-t-shirts"));
        var black = await factory.ColorIdAsync("Black");
        (await admin.AddVariantAsync(product.Id, black, await factory.SizeIdAsync("M"), 5)).EnsureSuccessStatusCode();
        return (product.Id, black);
    }

    /// <summary>The upload fails with 400 invalidImage and leaves no file and no image record behind.</summary>
    private async Task ShouldBeInvalidImageAsync(int productId, Func<Task<HttpResponseMessage>> upload)
    {
        var filesBefore = Directory.GetFiles(factory.UploadsPath).Length;

        var response = await upload();

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Code.ShouldBe("invalidImage");
        Directory.GetFiles(factory.UploadsPath).Length.ShouldBe(filesBefore);
        await using var context = factory.CreateDbContext();
        context.ProductImages.Count(image => image.ProductId == productId).ShouldBe(0);
    }
}
