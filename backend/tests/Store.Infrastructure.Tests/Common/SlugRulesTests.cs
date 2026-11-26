using Shouldly;
using Store.Application.Common.Slugs;

namespace Store.Infrastructure.Tests.Common;

/// <summary>004 research R3: slug generation and validation shared by products and categories.</summary>
public class SlugRulesTests
{
    [Theory]
    [InlineData("Test Hoodie", "test-hoodie")]
    [InlineData("  T-Shirts & Tops!! ", "t-shirts-tops")]
    [InlineData("Café", "cafe")]
    [InlineData("Air Max 90", "air-max-90")]
    [InlineData("ALL CAPS", "all-caps")]
    [InlineData("a--b__c", "a-b-c")]
    public void FromName_BuildsSlug(string name, string expected)
    {
        SlugRules.FromName(name).ShouldBe(expected);
    }

    [Theory]
    [InlineData("!!!")]
    [InlineData("   ")]
    [InlineData("")]
    [InlineData(null)]
    [InlineData("قميص")]
    public void FromName_WithoutLettersOrDigits_IsEmpty(string? name)
    {
        SlugRules.FromName(name).ShouldBeEmpty();
    }

    [Fact]
    public void ForChildCategory_JoinsParentSlugAndName()
    {
        SlugRules.ForChildCategory("men", "Hoodies").ShouldBe("men-hoodies");
        SlugRules.ForChildCategory("men", "T-Shirts").ShouldBe("men-t-shirts");
    }

    [Fact]
    public void ForChildCategory_NameWithoutLettersOrDigits_IsEmpty()
    {
        SlugRules.ForChildCategory("men", "!!!").ShouldBeEmpty();
    }

    [Theory]
    [InlineData("a")]
    [InlineData("a-1")]
    [InlineData("test-hoodie")]
    [InlineData("p019")]
    public void IsValid_AcceptsSlugForm(string slug)
    {
        SlugRules.IsValid(slug).ShouldBeTrue();
    }

    [Theory]
    [InlineData("A")]
    [InlineData("a--b")]
    [InlineData("-a")]
    [InlineData("a-")]
    [InlineData("a b")]
    [InlineData("café")]
    [InlineData("")]
    [InlineData(null)]
    public void IsValid_RejectsOtherForms(string? slug)
    {
        SlugRules.IsValid(slug).ShouldBeFalse();
    }

    [Fact]
    public void IsValid_RespectsMaxLength()
    {
        SlugRules.IsValid(new string('a', 200)).ShouldBeTrue();
        SlugRules.IsValid(new string('a', 201)).ShouldBeFalse();
    }

    [Fact]
    public void Filters_IsReservedForProducts()
    {
        SlugRules.IsReservedProductSlug("filters").ShouldBeTrue();
        SlugRules.IsReservedProductSlug("filters-2").ShouldBeFalse();
    }
}
