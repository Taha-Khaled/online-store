using Microsoft.Extensions.Options;
using Store.Application.Common.Storage;

namespace Store.Infrastructure.Storage;

/// <summary>
/// Keeps uploaded files in the folder from <see cref="UploadsOptions"/> (004 research R9). Names are
/// generated GUIDs; a name with a folder part is refused, so a path can never leave the folder.
/// </summary>
public sealed class LocalFileStorage(IOptions<UploadsOptions> options) : IFileStorage
{
    private const int BufferSize = 81_920;

    public async Task<string> SaveAsync(Stream content, string extension, CancellationToken cancellationToken = default)
    {
        EnsureValidExtension(extension);
        var folder = Folder();
        Directory.CreateDirectory(folder);

        var fileName = $"{Guid.NewGuid():N}{extension}";
        await using var file = new FileStream(
            Path.Combine(folder, fileName),
            FileMode.CreateNew,
            FileAccess.Write,
            FileShare.None,
            BufferSize,
            useAsync: true);
        await content.CopyToAsync(file, cancellationToken);
        return fileName;
    }

    public Task DeleteAsync(string fileName, CancellationToken cancellationToken = default)
    {
        EnsurePlainFileName(fileName);
        File.Delete(Path.Combine(Folder(), fileName));
        return Task.CompletedTask;
    }

    private string Folder() =>
        options.Value.Path ?? throw new InvalidOperationException("The uploads folder ('Uploads:Path') is not configured.");

    private static void EnsureValidExtension(string extension)
    {
        if (extension.Length < 2 || extension[0] != '.' || !extension[1..].All(char.IsAsciiLetterOrDigit))
        {
            throw new ArgumentException($"'{extension}' is not a file extension.", nameof(extension));
        }
    }

    private static void EnsurePlainFileName(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)
            || fileName is "." or ".."
            || Path.GetFileName(fileName) != fileName
            || fileName.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
        {
            throw new ArgumentException("Only a plain file name can be deleted.", nameof(fileName));
        }
    }
}
