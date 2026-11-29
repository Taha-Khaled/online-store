using Shouldly;
using Store.Domain.Entities;

namespace Store.Domain.Tests.Entities;

public class ProductImageTests
{
    [Fact]
    public void MarkMain_And_ClearMain_SetTheFlag()
    {
        var image = CreateImage(isMain: false);

        image.MarkMain();
        image.IsMain.ShouldBeTrue();

        image.ClearMain();
        image.IsMain.ShouldBeFalse();
    }

    [Theory]
    [InlineData(1)]
    [InlineData(500)]
    [InlineData(1_000)]
    public void SetDisplayOrder_WithinRange_SetsIt(int displayOrder)
    {
        var image = CreateImage(isMain: true);

        image.SetDisplayOrder(displayOrder);

        image.DisplayOrder.ShouldBe(displayOrder);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(1_001)]
    public void SetDisplayOrder_OutOfRange_ThrowsAndKeepsTheOrder(int displayOrder)
    {
        var image = CreateImage(isMain: true);

        Should.Throw<DomainException>(() => image.SetDisplayOrder(displayOrder));

        image.DisplayOrder.ShouldBe(3);
    }

    private static ProductImage CreateImage(bool isMain) => new(1, 2, "/images/uploads/a.png", 3, isMain);
}
