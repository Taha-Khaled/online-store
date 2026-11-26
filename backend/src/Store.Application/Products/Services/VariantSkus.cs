using System.Globalization;

namespace Store.Application.Products.Services;

/// <summary>
/// SKUs of admin-created variants (spec FR-014, research R7): <c>P</c> + product id padded to at
/// least 3 digits + color + size, uppercase, letters and digits only (<c>P019-BLACK-M</c>). Seeded
/// SKUs keep their 001 format and never start with <c>P</c> + digit, so the two cannot collide.
/// </summary>
public static class VariantSkus
{
    public static string For(int productId, string colorName, string sizeName) =>
        $"P{productId.ToString("D3", CultureInfo.InvariantCulture)}-{Code(colorName)}-{Code(sizeName)}";

    private static string Code(string name) =>
        new string(name.Where(char.IsAsciiLetterOrDigit).ToArray()).ToUpperInvariant();
}
