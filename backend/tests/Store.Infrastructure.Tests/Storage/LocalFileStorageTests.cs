using Microsoft.Extensions.Options;
using Shouldly;
using Store.Infrastructure.Storage;

namespace Store.Infrastructure.Tests.Storage;

/// <summary>004 research R9: uploaded files get generated names and never leave the uploads folder.</summary>
public sealed class LocalFileStorageTests : IDisposable
{
    private readonly string _folder = Path.Combine(Path.GetTempPath(), "StoreStorageTests", Guid.NewGuid().ToString("N"));
    private readonly LocalFileStorage _storage;

    public LocalFileStorageTests()
    {
        _storage = new LocalFileStorage(Options.Create(new UploadsOptions { Path = _folder }));
    }

    public void Dispose()
    {
        if (Directory.Exists(_folder))
        {
            Directory.Delete(_folder, recursive: true);
        }
    }

    [Fact]
    public async Task Save_WritesBytesUnderAGeneratedNameWithTheExtension()
    {
        byte[] bytes = [1, 2, 3, 4];

        var fileName = await _storage.SaveAsync(new MemoryStream(bytes), ".png");

        Path.GetExtension(fileName).ShouldBe(".png");
        Guid.TryParseExact(Path.GetFileNameWithoutExtension(fileName), "N", out _).ShouldBeTrue();
        (await File.ReadAllBytesAsync(Path.Combine(_folder, fileName))).ShouldBe(bytes);
    }

    [Fact]
    public async Task Save_TwiceGivesTwoDifferentFiles()
    {
        var first = await _storage.SaveAsync(new MemoryStream([1]), ".jpg");
        var second = await _storage.SaveAsync(new MemoryStream([1]), ".jpg");

        first.ShouldNotBe(second);
        Directory.GetFiles(_folder).Length.ShouldBe(2);
    }

    [Theory]
    [InlineData("png")]
    [InlineData(".")]
    [InlineData(".p/g")]
    [InlineData("")]
    public async Task Save_InvalidExtension_IsRefused(string extension)
    {
        await Should.ThrowAsync<ArgumentException>(() => _storage.SaveAsync(new MemoryStream([1]), extension));
    }

    [Fact]
    public async Task Delete_RemovesTheFile()
    {
        var fileName = await _storage.SaveAsync(new MemoryStream([1]), ".webp");

        await _storage.DeleteAsync(fileName);

        File.Exists(Path.Combine(_folder, fileName)).ShouldBeFalse();
    }

    [Fact]
    public async Task Delete_MissingFile_DoesNothing()
    {
        Directory.CreateDirectory(_folder);

        await Should.NotThrowAsync(() => _storage.DeleteAsync("missing.png"));
    }

    [Theory]
    [InlineData(@"..\x.png")]
    [InlineData("../x.png")]
    [InlineData("sub/x.png")]
    [InlineData("..")]
    [InlineData(".")]
    [InlineData("")]
    [InlineData("  ")]
    public async Task Delete_NameWithAFolderPart_IsRefused(string fileName)
    {
        await Should.ThrowAsync<ArgumentException>(() => _storage.DeleteAsync(fileName));
    }

    [Fact]
    public async Task MissingFolderSetting_Throws()
    {
        var storage = new LocalFileStorage(Options.Create(new UploadsOptions()));

        await Should.ThrowAsync<InvalidOperationException>(() => storage.SaveAsync(new MemoryStream([1]), ".png"));
    }
}
