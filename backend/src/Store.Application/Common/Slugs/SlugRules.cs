using System.Globalization;
using System.Text;

namespace Store.Application.Common.Slugs;

/// <summary>
/// Slug rules shared by products and categories (004 research R3): lowercase ASCII letters and
/// digits, words joined by single hyphens.
/// </summary>
public static class SlugRules
{
    public const int MaxLength = 200;

    public const string InvalidMessage = "Slug must contain lowercase letters and digits joined by single hyphens.";

    /// <summary>Product slugs taken by fixed public routes (<c>/api/products/filters</c>).</summary>
    public static readonly IReadOnlyList<string> ReservedProductSlugs = ["filters"];

    /// <summary>
    /// Builds a slug from a name: accents dropped, lowercased, every run of other characters becomes
    /// one hyphen, no leading or trailing hyphen. Empty when the name has no letters or digits.
    /// </summary>
    public static string FromName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return string.Empty;
        }

        var slug = new StringBuilder(name.Length);
        var pendingHyphen = false;
        foreach (var character in name.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character) == UnicodeCategory.NonSpacingMark)
            {
                continue;
            }

            var lower = char.ToLowerInvariant(character);
            if (!IsSlugCharacter(lower))
            {
                pendingHyphen = slug.Length > 0;
                continue;
            }

            if (pendingHyphen)
            {
                slug.Append('-');
                pendingHyphen = false;
            }

            slug.Append(lower);
        }

        return slug.ToString();
    }

    /// <summary>A child category slug: the parent's slug, a hyphen, then the child's name as a slug (<c>men-hoodies</c>).</summary>
    public static string ForChildCategory(string parentSlug, string? name)
    {
        var childSlug = FromName(name);
        return childSlug.Length == 0 ? string.Empty : $"{parentSlug}-{childSlug}";
    }

    /// <summary>True when the slug is already in slug form and at most <see cref="MaxLength"/> characters.</summary>
    public static bool IsValid(string? slug)
    {
        if (string.IsNullOrEmpty(slug) || slug.Length > MaxLength)
        {
            return false;
        }

        if (slug.StartsWith('-') || slug.EndsWith('-') || slug.Contains("--", StringComparison.Ordinal))
        {
            return false;
        }

        return slug.All(character => character == '-' || IsSlugCharacter(character));
    }

    public static bool IsReservedProductSlug(string slug) => ReservedProductSlugs.Contains(slug, StringComparer.Ordinal);

    private static bool IsSlugCharacter(char character) => char.IsAsciiLetterLower(character) || char.IsAsciiDigit(character);
}
