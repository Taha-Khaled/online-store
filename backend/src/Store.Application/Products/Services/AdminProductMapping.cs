using System.Linq.Expressions;
using Store.Application.Products.Responses;
using Store.Domain.Entities;

namespace Store.Application.Products.Services;

/// <summary>SQL projections shared by the admin product, variant and image services.</summary>
public static class AdminProductMapping
{
    public static readonly Expression<Func<ProductVariant, AdminVariantResponse>> ToVariant = variant =>
        new AdminVariantResponse(
            variant.Id,
            variant.ColorId,
            variant.Color.Name,
            variant.SizeId,
            variant.Size.Name,
            variant.Sku,
            variant.Stock,
            variant.RowVersion);

    public static readonly Expression<Func<ProductImage, AdminImageResponse>> ToImage = image =>
        new AdminImageResponse(
            image.Id,
            image.Url,
            image.ColorId,
            image.Color != null ? image.Color.Name : null,
            image.DisplayOrder,
            image.IsMain);
}
