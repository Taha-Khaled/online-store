using Shouldly;
using Store.Application.Common;

namespace Store.Infrastructure.Tests.Shop;

/// <summary>003 research R3 (shipping fee ≥ 0) and 004 research R4 (low-stock threshold ≥ 1).</summary>
public class ShopOptionsValidatorTests
{
    private readonly ShopOptionsValidator _validator = new();

    [Theory]
    [InlineData(0)]
    [InlineData(50)]
    public void ZeroOrPositiveFee_Passes(int fee)
    {
        _validator.Validate(null, new ShopOptions { ShippingFee = fee }).Succeeded.ShouldBeTrue();
    }

    [Fact]
    public void NegativeFee_FailsNamingTheKey()
    {
        var result = _validator.Validate(null, new ShopOptions { ShippingFee = -1 });

        result.Failed.ShouldBeTrue();
        result.Failures.ShouldBe(["'Shop:ShippingFee' must be 0 or more."]);
    }

    [Fact]
    public void Default_Is50()
    {
        new ShopOptions().ShippingFee.ShouldBe(50m);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    public void ThresholdOfOneOrMore_Passes(int threshold)
    {
        _validator.Validate(null, new ShopOptions { LowStockThreshold = threshold }).Succeeded.ShouldBeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void ThresholdBelowOne_FailsNamingTheKey(int threshold)
    {
        var result = _validator.Validate(null, new ShopOptions { LowStockThreshold = threshold });

        result.Failed.ShouldBeTrue();
        result.Failures.ShouldBe(["'Shop:LowStockThreshold' must be 1 or more."]);
    }

    [Fact]
    public void BothInvalid_ReportsBothKeys()
    {
        var result = _validator.Validate(null, new ShopOptions { ShippingFee = -1, LowStockThreshold = 0 });

        result.Failures.ShouldBe(
        [
            "'Shop:ShippingFee' must be 0 or more.",
            "'Shop:LowStockThreshold' must be 1 or more."
        ]);
    }

    [Fact]
    public void DefaultThreshold_Is3()
    {
        new ShopOptions().LowStockThreshold.ShouldBe(3);
    }
}
