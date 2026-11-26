using Shouldly;
using Store.Domain;
using Store.Domain.Entities;

namespace Store.Domain.Tests.Entities;

/// <summary>Admin product rules (data-model.md "Changed: Product").</summary>
public class ProductTests
{
    private static readonly DateTime Now = new(2026, 11, 26, 10, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Create_StartsInactive_WithGivenDetails()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, isFeatured: true, Now);

        product.IsActive.ShouldBeFalse();
        product.CategoryId.ShouldBe(4);
        product.Name.ShouldBe("Test Hoodie");
        product.Slug.ShouldBe("test-hoodie");
        product.Description.ShouldBe("Warm");
        product.Price.ShouldBe(500m);
        product.IsFeatured.ShouldBeTrue();
        product.CreatedAt.ShouldBe(Now);
    }

    [Theory]
    [InlineData("", "slug", 1)]
    [InlineData("  ", "slug", 1)]
    [InlineData("Name", "", 1)]
    [InlineData("Name", " ", 1)]
    [InlineData("Name", "slug", 0)]
    [InlineData("Name", "slug", -1)]
    public void Create_InvalidDetails_Throws(string name, string slug, decimal price)
    {
        Should.Throw<DomainException>(() => Product.Create(4, name, slug, string.Empty, price, false, Now));
    }

    [Fact]
    public void UpdateDetails_ChangesFields_ButNeverActiveFlagOrCreatedDate()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);
        product.Activate();

        product.UpdateDetails(5, "Zip Hoodie", "zip-hoodie", "Warmer", 650.50m, true);

        product.CategoryId.ShouldBe(5);
        product.Name.ShouldBe("Zip Hoodie");
        product.Slug.ShouldBe("zip-hoodie");
        product.Description.ShouldBe("Warmer");
        product.Price.ShouldBe(650.50m);
        product.IsFeatured.ShouldBeTrue();
        product.IsActive.ShouldBeTrue();
        product.CreatedAt.ShouldBe(Now);
    }

    [Theory]
    [InlineData("", "slug", 1)]
    [InlineData("Name", "", 1)]
    [InlineData("Name", "slug", 0)]
    public void UpdateDetails_InvalidDetails_ThrowsAndKeepsValues(string name, string slug, decimal price)
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);

        Should.Throw<DomainException>(() => product.UpdateDetails(5, name, slug, "x", price, true));

        product.Name.ShouldBe("Test Hoodie");
        product.Price.ShouldBe(500m);
        product.CategoryId.ShouldBe(4);
    }

    [Fact]
    public void ActivateAndDeactivate_FlipTheFlag_AndAreIdempotent()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);

        product.Activate();
        product.Activate();
        product.IsActive.ShouldBeTrue();

        product.Deactivate();
        product.Deactivate();
        product.IsActive.ShouldBeFalse();
    }
}
