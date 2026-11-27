namespace Store.Application.Common.Storage;

/// <summary>Stores uploaded files under generated names, never the uploaded name (004 research R9).</summary>
public interface IFileStorage
{
    /// <summary>Writes the content to a new file named <c>{guid}{extension}</c> and returns that name.</summary>
    Task<string> SaveAsync(Stream content, string extension, CancellationToken cancellationToken = default);

    /// <summary>Deletes a file by its plain name (no folders); does nothing when it does not exist.</summary>
    Task DeleteAsync(string fileName, CancellationToken cancellationToken = default);
}
