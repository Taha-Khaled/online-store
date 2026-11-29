using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US5 and AC 9: the admin adds, renames and removes categories with one level of nesting (spec
/// FR-026–FR-029; research R10). Own database; each test creates the categories it changes.
/// </summary>
public class AdminCategoryTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task HoodiesUnderMen_Returns201WithMenHoodies_ShowsPublicly_AndTheSameNameAgainIs409()
    {
        using var admin = await factory.LoginAdminAsync();
        var men = await factory.CategoryIdAsync("men");

        var response = await admin.PostAsJsonAsync("/api/admin/categories", new { name = " Hoodies ", parentId = men });

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var created = await response.ReadJsonAsync<AdminCategoryBody>();
        response.Headers.Location!.ToString().ShouldBe($"/api/admin/categories/{created.Id}");
        created.ShouldBe(new AdminCategoryBody(created.Id, "Hoodies", "men-hoodies", men));

        using var anonymous = factory.CreateClient();
        var tree = await (await anonymous.GetAsync("/api/categories")).ReadOkAsync<List<PublicCategoryBody>>();
        tree.Single(category => category.Slug == "men").Children.ShouldContain(child => child.Slug == "men-hoodies" && child.Name == "Hoodies");

        var again = await admin.PostAsJsonAsync("/api/admin/categories", new { name = "Hoodies", parentId = men });
        again.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await again.ReadErrorAsync()).Code.ShouldBe("slugAlreadyExists");
    }

    [Fact]
    public async Task TopLevelAccessories_GetsSlugAccessories()
    {
        using var admin = await factory.LoginAdminAsync();

        var created = await (await admin.PostAsJsonAsync("/api/admin/categories", new { name = "Accessories" })).ReadOkAsync<AdminCategoryBody>();

        created.Slug.ShouldBe("accessories");
        created.ParentId.ShouldBeNull();
    }

    [Theory]
    [InlineData("men-t-shirts")]
    [InlineData(null)]
    public async Task ParentThatIsAChildOrUnknown_Returns400OnParentId(string? parentSlug)
    {
        using var admin = await factory.LoginAdminAsync();
        var parentId = parentSlug is null ? 99999 : await factory.CategoryIdAsync(parentSlug);

        var response = await admin.PostAsJsonAsync("/api/admin/categories", new { name = "Polo Shirts", parentId });

        await ShouldBeFieldErrorAsync(response, "parentId");
    }

    [Theory]
    [InlineData("x", "name")]
    [InlineData("!!!", "name")]
    [InlineData("", "name")]
    [InlineData(null, "name")]
    public async Task InvalidName_Returns400OnName(string? name, string field)
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.PostAsJsonAsync("/api/admin/categories", new { name });

        await ShouldBeFieldErrorAsync(response, field);
    }

    [Fact]
    public async Task NameOf101Characters_Returns400_And100IsAccepted()
    {
        using var admin = await factory.LoginAdminAsync();

        var tooLong = await admin.PostAsJsonAsync("/api/admin/categories", new { name = new string('a', 101) });
        var longest = await admin.PostAsJsonAsync("/api/admin/categories", new { name = new string('b', 100) });

        await ShouldBeFieldErrorAsync(tooLong, "name");
        longest.StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Fact]
    public async Task ParentIdZero_Returns400OnParentId()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.PostAsJsonAsync("/api/admin/categories", new { name = "Zero Parent", parentId = 0 });

        await ShouldBeFieldErrorAsync(response, "parentId");
    }

    [Fact]
    public async Task Rename_KeepsTheSlugAndParent()
    {
        using var admin = await factory.LoginAdminAsync();
        var women = await factory.CategoryIdAsync("women");
        var created = await (await admin.PostAsJsonAsync("/api/admin/categories", new { name = "Sweaters", parentId = women })).ReadOkAsync<AdminCategoryBody>();

        var renamed = await (await admin.PutAsJsonAsync($"/api/admin/categories/{created.Id}", new { name = "Sweaters & Cardigans" }))
            .ReadOkAsync<AdminCategoryBody>();

        renamed.ShouldBe(new AdminCategoryBody(created.Id, "Sweaters & Cardigans", "women-sweaters", women));
    }

    [Fact]
    public async Task RenameWithAnInvalidName_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.CategoryIdAsync("women-tops");

        var response = await admin.PutAsJsonAsync($"/api/admin/categories/{id}", new { name = " " });

        await ShouldBeFieldErrorAsync(response, "name");
    }

    [Theory]
    [InlineData("men")]
    [InlineData("men-t-shirts")]
    public async Task DeleteACategoryWithChildrenOrProducts_Returns409CategoryInUse(string slug)
    {
        using var admin = await factory.LoginAdminAsync();
        var id = await factory.CategoryIdAsync(slug);

        var response = await admin.DeleteAsync($"/api/admin/categories/{id}");

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("categoryInUse");
        (await factory.CategoryIdAsync(slug)).ShouldBe(id);
    }

    [Fact]
    public async Task DeleteAnEmptyCategory_Returns204_AndItIsGone()
    {
        using var admin = await factory.LoginAdminAsync();
        var men = await factory.CategoryIdAsync("men");
        var created = await (await admin.PostAsJsonAsync("/api/admin/categories", new { name = "Jackets", parentId = men })).ReadOkAsync<AdminCategoryBody>();

        var response = await admin.DeleteAsync($"/api/admin/categories/{created.Id}");

        response.StatusCode.ShouldBe(HttpStatusCode.NoContent);
        (await admin.DeleteAsync($"/api/admin/categories/{created.Id}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task UnknownCategory_Returns404_ForRenameAndDelete()
    {
        using var admin = await factory.LoginAdminAsync();

        var rename = await admin.PutAsJsonAsync("/api/admin/categories/99999", new { name = "Ghosts" });
        var delete = await admin.DeleteAsync("/api/admin/categories/99999");

        rename.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await rename.ReadErrorAsync()).Code.ShouldBe("categoryNotFound");
        delete.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await delete.ReadErrorAsync()).Code.ShouldBe("categoryNotFound");
    }

    private static async Task ShouldBeFieldErrorAsync(HttpResponseMessage response, string field)
    {
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors!.Keys.ShouldContain(field);
    }

    private sealed record AdminCategoryBody(int Id, string Name, string Slug, int? ParentId);

    private sealed record PublicCategoryChildBody(string Name, string Slug);

    private sealed record PublicCategoryBody(string Name, string Slug, List<PublicCategoryChildBody> Children);
}
