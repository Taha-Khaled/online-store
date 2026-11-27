using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>004 research R9: the uploads folder is served at /images/uploads, images only, with nosniff.</summary>
public class UploadedImagesServingTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Theory]
    [InlineData("served.png", "image/png")]
    [InlineData("served.jpg", "image/jpeg")]
    [InlineData("served.webp", "image/webp")]
    public async Task ImageInTheUploadsFolder_IsServedWithItsTypeAndNoSniff(string fileName, string contentType)
    {
        using var client = factory.CreateClient();
        byte[] bytes = [9, 8, 7];
        await File.WriteAllBytesAsync(Path.Combine(factory.UploadsPath, fileName), bytes);

        var response = await client.GetAsync($"/images/uploads/{fileName}");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        response.Content.Headers.ContentType!.MediaType.ShouldBe(contentType);
        response.Headers.GetValues("X-Content-Type-Options").ShouldBe(["nosniff"]);
        (await response.Content.ReadAsByteArrayAsync()).ShouldBe(bytes);
    }

    [Theory]
    [InlineData("notes.txt")]
    [InlineData("page.html")]
    public async Task OtherFileTypes_AreNotServed(string fileName)
    {
        using var client = factory.CreateClient();
        await File.WriteAllTextAsync(Path.Combine(factory.UploadsPath, fileName), "<script>alert(1)</script>");

        var response = await client.GetAsync($"/images/uploads/{fileName}");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task FolderListing_IsNotServed()
    {
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/images/uploads/");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }
}
