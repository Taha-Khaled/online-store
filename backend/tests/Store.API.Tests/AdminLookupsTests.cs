using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>Spec FR-003: colors, sizes and the category tree with ids for admin forms (001 seed).</summary>
public class AdminLookupsTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private sealed record Color(int Id, string Name, string Hex);

    private sealed record Size(int Id, string Name, int DisplayOrder);

    private sealed record Child(int Id, string Name, string Slug);

    private sealed record Category(int Id, string Name, string Slug, List<Child> Children);

    private sealed record Lookups(List<Color> Colors, List<Size> Sizes, List<Category> Categories);

    [Fact]
    public async Task Get_ReturnsColorsByName_WithHexAndIds()
    {
        var lookups = await GetLookupsAsync();

        lookups.Colors.Select(color => $"{color.Name} {color.Hex}").ShouldBe(
        [
            "Beige #D8C8A8", "Black #000000", "Blue #2E6DB4", "Brown #6B4423",
            "Gray #8E8E8E", "Navy #1F2A44", "Red #C0392B", "White #FFFFFF"
        ]);
        lookups.Colors.ShouldAllBe(color => color.Id > 0);
        lookups.Colors.Select(color => color.Id).ShouldBeUnique();
    }

    [Fact]
    public async Task Get_ReturnsSizesInDisplayOrder()
    {
        var lookups = await GetLookupsAsync();

        lookups.Sizes.Select(size => size.Name).ShouldBe(
            ["XS", "S", "M", "L", "XL", "XXL", "38", "39", "40", "41", "42", "43", "44", "45"]);
        lookups.Sizes.Select(size => size.DisplayOrder).ShouldBe([1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17]);
        lookups.Sizes.ShouldAllBe(size => size.Id > 0);
    }

    [Fact]
    public async Task Get_ReturnsCategoryTreeByName_WithIdsAndSlugs()
    {
        var lookups = await GetLookupsAsync();

        lookups.Categories.Select(Describe).ShouldBe(
        [
            "Men/men: Pants/men-pants, Shirts/men-shirts, T-Shirts/men-t-shirts",
            "Shoes/shoes: Formal/shoes-formal, Sandals/shoes-sandals, Sneakers/shoes-sneakers",
            "Women/women: Dresses/women-dresses, Pants/women-pants, Tops/women-tops"
        ]);
        var ids = lookups.Categories.Select(category => category.Id)
            .Concat(lookups.Categories.SelectMany(category => category.Children).Select(child => child.Id))
            .ToList();
        ids.Count.ShouldBe(12);
        ids.ShouldBeUnique();
    }

    private async Task<Lookups> GetLookupsAsync()
    {
        using var client = await factory.LoginAdminAsync();

        var response = await client.GetAsync("/api/admin/lookups");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        return await response.ReadJsonAsync<Lookups>();
    }

    private static string Describe(Category category) =>
        $"{category.Name}/{category.Slug}: " + string.Join(", ", category.Children.Select(child => $"{child.Name}/{child.Slug}"));
}
