using Shouldly;
using Store.Domain.Entities;

namespace Store.Domain.Tests.Entities;

public class CategoryTests
{
    [Fact]
    public void Create_WithoutParent_IsTopLevel()
    {
        var category = Category.Create("Accessories", "accessories", null);

        category.Name.ShouldBe("Accessories");
        category.Slug.ShouldBe("accessories");
        category.ParentCategoryId.ShouldBeNull();
    }

    [Fact]
    public void Create_UnderATopLevelCategory_IsItsChild()
    {
        var men = new Category("Men", "men", null);

        var hoodies = Category.Create("Hoodies", "men-hoodies", men);

        hoodies.ParentCategoryId.ShouldBe(men.Id);
        hoodies.Slug.ShouldBe("men-hoodies");
    }

    [Fact]
    public void Create_UnderAChildCategory_Throws()
    {
        var tShirts = new Category("T-Shirts", "men-t-shirts", 1);

        Should.Throw<DomainException>(() => Category.Create("Polo", "men-t-shirts-polo", tShirts));
    }

    [Theory]
    [InlineData("", "slug")]
    [InlineData(" ", "slug")]
    [InlineData("Name", "")]
    [InlineData("Name", " ")]
    public void Create_BlankNameOrSlug_Throws(string name, string slug)
    {
        Should.Throw<DomainException>(() => Category.Create(name, slug, null));
    }

    [Fact]
    public void Rename_ChangesOnlyTheName()
    {
        var category = new Category("Hoodies", "men-hoodies", 1);

        category.Rename("Hoodies & Sweatshirts");

        category.Name.ShouldBe("Hoodies & Sweatshirts");
        category.Slug.ShouldBe("men-hoodies");
        category.ParentCategoryId.ShouldBe(1);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Rename_Blank_ThrowsAndKeepsTheName(string name)
    {
        var category = new Category("Hoodies", "men-hoodies", 1);

        Should.Throw<DomainException>(() => category.Rename(name));

        category.Name.ShouldBe("Hoodies");
    }
}
